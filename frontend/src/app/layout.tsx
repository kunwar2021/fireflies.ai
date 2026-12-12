import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/AppShell";
import "./globals.css";

export const metadata: Metadata = {
  title: "Fireflies.ai — AI Meeting Notes & Transcripts",
  description:
    "Transcribe, summarize, search, and collaborate on your team meetings with AskFred.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans antialiased selection:bg-[#EDE9FE] selection:text-[#5B21B6]">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
