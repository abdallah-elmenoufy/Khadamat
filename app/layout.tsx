import type { Metadata, Viewport } from "next";
import { Cairo } from "next/font/google";
import "./globals.css";

const cairo = Cairo({ subsets: ["arabic", "latin"], variable: "--font-text" });

export const metadata: Metadata = {
  title: { default: "خدمات", template: "%s | خدمات" },
  description: "ناس جرّبها جيرانك",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#CDD2D3", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={cairo.variable}>
      <body>{children}</body>
    </html>
  );
}
