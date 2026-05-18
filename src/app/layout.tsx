import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pointalism AI — Turn Images Into Living Illustrations",
  description:
    "Convert photos, text, and objects into beautiful pointillism and geometric artwork using adaptive AI rendering.",
  openGraph: {
    title: "Pointalism AI",
    description: "AI-powered pointillism and geometric illustration engine",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-[#080810] text-white">{children}</body>
    </html>
  );
}
