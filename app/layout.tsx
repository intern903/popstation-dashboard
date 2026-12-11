import type { Metadata } from "next";
import { Fraunces, Outfit } from "next/font/google";
import "./globals.css";

/*
 * Display: Fraunces (bold italic) — the warm, considered headline voice.
 * Body/UI: Outfit — the logo, body and everything you click.
 */
const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
  style: ["normal", "italic"],
  axes: ["opsz", "SOFT", "WONK"],
});

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Pop Station — Vision Command Center",
  description:
    "From expertise to ecosystem. See where your business is today — and everywhere it could go.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${outfit.variable}`}
    >
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
