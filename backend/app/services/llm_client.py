import json
import logging
from typing import TypeVar

import httpx
from pydantic import BaseModel, ValidationError

from app.core.config import get_settings

logger = logging.getLogger(__name__)
T = TypeVar("T", bound=BaseModel)


def _strip_code_fences(raw: str) -> str:
    text = raw.strip()
    if text.startswith("```"):
        lines = text.splitlines()
        if len(lines) >= 3 and lines[-1].strip().startswith("```"):
            return "\n".join(lines[1:-1]).strip()
    return text


def call_llm_structured(system_prompt: str, user_prompt: str, response_model: type[T]) -> T | None:
    """Invoke Gemini or OpenAI when an API key is configured; return None to fall back offline."""
    settings = get_settings()
    gemini_key = settings.gemini_api_key.strip()
    openai_key = settings.openai_api_key.strip()

    if not gemini_key and not openai_key:
        return None

    try:
        if gemini_key:
            raw_json = _call_gemini(gemini_key, system_prompt, user_prompt)
        else:
            raw_json = _call_openai(openai_key, system_prompt, user_prompt)
        cleaned = _strip_code_fences(raw_json)
        return response_model.model_validate_json(cleaned)
    except (httpx.HTTPError, json.JSONDecodeError, ValidationError, KeyError, IndexError, ValueError) as exc:
        logger.warning("LLM structured call failed, falling back to deterministic engine: %s", exc)
        return None


_FALLBACK_GEMINI_MODELS = (
    "gemini-3.5-flash-lite",
    "gemini-3.8-flash",
    "gemini-3.6-flash",
)


def _call_gemini(api_key: str, system_prompt: str, user_prompt: str) -> str:
    primary = get_settings().gemini_model.strip() or "gemini-3.5-flash-lite"
    candidates = list(dict.fromkeys([primary, *_FALLBACK_GEMINI_MODELS]))
    headers = {"x-goog-api-key": api_key}
    payload = {
        "systemInstruction": {"parts": [{"text": system_prompt}]},
        "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
        "generationConfig": {
            "temperature": 0.1,
            "responseMimeType": "application/json",
        },
    }

    last_exc: httpx.HTTPError | None = None
    with httpx.Client(timeout=12.0) as client:
        for model in candidates:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
            try:
                response = client.post(url, json=payload, headers=headers)
                if response.status_code in {404, 429, 500, 502, 503, 504} and model != candidates[-1]:
                    logger.warning("Gemini model %s returned HTTP %s, trying fallback model.", model, response.status_code)
                    continue
                response.raise_for_status()
                data = response.json()
                return data["candidates"][0]["content"]["parts"][0]["text"]
            except httpx.TimeoutException as exc:
                last_exc = exc
                if model != candidates[-1]:
                    logger.warning("Gemini model %s timed out, trying fallback model.", model)
                    continue
                raise
            except httpx.HTTPError as exc:
                last_exc = exc
                if model != candidates[-1]:
                    continue
                raise

    if last_exc is not None:
        raise last_exc
    raise RuntimeError("No Gemini model candidates available.")


def _call_openai(api_key: str, system_prompt: str, user_prompt: str) -> str:
    url = "https://api.openai.com/v1/chat/completions"
    headers = {"Authorization": f"Bearer {api_key}"}
    payload = {
        "model": "gpt-4o-mini",
        "temperature": 0.2,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
    }
    with httpx.Client(timeout=25.0) as client:
        response = client.post(url, headers=headers, json=payload)
        response.raise_for_status()
        data = response.json()
    return data["choices"][0]["message"]["content"]
