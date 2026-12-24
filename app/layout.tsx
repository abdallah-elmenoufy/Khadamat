import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Arabic, Lalezar } from "next/font/google";
import "./globals.css";

const plex = IBM_Plex_Sans_Arabic({ subsets: ["arabic", "latin"], weight: ["400", "500", "600", "700"], variable: "--font-text" });
const lalezar = Lalezar({ subsets: ["arabic", "latin"], weight: "400", variable: "--font-sign" });

export const metadata: Metadata = {
  title: { default: "خدمات", template: "%s | خدمات" },
  description: "ناس جرّبها جيرانك",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#E6EDF8", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={`${plex.variable} ${lalezar.variable}`}>
      <body>{children}</body>
    </html>
  );
}
