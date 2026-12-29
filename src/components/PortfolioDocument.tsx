import type { ReactNode } from "react";
import { Hanken_Grotesk } from "next/font/google";
import type { Locale } from "@/lib/cv-data";

const hanken = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-hanken", display: "swap" });

export default function PortfolioDocument({ children, locale }: { children: ReactNode; locale: Locale }) {
  return (
    <html lang={locale} className={`${hanken.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
