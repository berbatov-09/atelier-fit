import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "UnisizeFit — Cross-Brand Clothing Size Index",
  description:
    "Editorial clothing size recommender across Zara, H&M, Uniqlo, Levi's, Nike, and Marks & Spencer based on your tailored body measurements.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <body className="min-h-full bg-[var(--bg-sheet)] text-[var(--ink-primary)] selection:bg-[var(--accent)] selection:text-[var(--accent-ink)]">
        {children}
      </body>
    </html>
  );
}
