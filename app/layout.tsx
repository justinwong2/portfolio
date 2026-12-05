import type { Metadata } from "next";
import "./globals.css";
import "./garden.css";

export const metadata: Metadata = {
  title: "Justin Wong",
  description:
    "Justin Wong: Year 4 NUS Business Analytics student into software engineering, AI agents and cloud, slowly hiking every US national park.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // The inline script adds .js before first paint, so scroll reveals only hide content when scripts run.
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Loaded by family name, not next/font: the garden canvas draws names in "Shippori Mincho" by name. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&family=Shippori+Mincho:wght@500;700&display=swap" rel="stylesheet" />
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js');" }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
