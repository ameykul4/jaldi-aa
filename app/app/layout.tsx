import type { Metadata, Viewport } from "next";
import { Big_Shoulders, Geist } from "next/font/google";
import { Footer } from "../components/site/Footer";
import "./globals.css";

const display = Big_Shoulders({ variable: "--font-display", subsets: ["latin"], weight: ["700", "800", "900"] });
const ui = Geist({ variable: "--font-ui", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Jaldi Aa",
  description: "An AI agent that watches every game you care about and calls you back to the screen just before something big happens.",
};
export const viewport: Viewport = { themeColor: "#faf9f6" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${ui.variable} antialiased`}>
      <body className="flex min-h-full flex-col">
        {children}
        <Footer />
      </body>
    </html>
  );
}
