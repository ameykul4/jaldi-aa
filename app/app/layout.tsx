import type { Metadata } from "next";
import { Big_Shoulders, Hanken_Grotesk } from "next/font/google";
import "./globals.css";

const display = Big_Shoulders({ variable: "--font-display", subsets: ["latin"], weight: ["700", "800", "900"] });
const ui = Hanken_Grotesk({ variable: "--font-ui", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Jaldi Aa",
  description: "A match-day attention companion: it watches every game you care about and tells you when to look.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${ui.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {children}
        <footer className="mx-auto w-full max-w-6xl px-4 pb-8 pt-4 text-xs text-dim">
          <p>
            Football data: StatsBomb Open Data (non-commercial, attribution required). Cricket data: Cricsheet (Open Data Commons Attribution).
            No match footage is hosted here; &ldquo;Watch the real moment&rdquo; opens official FIFA sources. A design prototype for Dream11, not a Dream11 product.
            Fonts, sounds and stickers: see ATTRIBUTION.md in the repository.
          </p>
        </footer>
      </body>
    </html>
  );
}
