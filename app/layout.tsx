import type { Metadata, Viewport } from "next";
import "@fontsource/dm-sans/400.css";
import "@fontsource/dm-sans/600.css";
import "@fontsource/space-grotesk/700.css";
import "@fontsource/pixelify-sans/600.css";
import "./globals.css";

export const metadata: Metadata = { title: "niteveil.net — Conversation Video Maker", description: "Create, animate and export text conversation videos." };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
      </body>
    </html>
  );
}
