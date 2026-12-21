import type { Metadata } from "next";
import { EB_Garamond, IM_Fell_English } from "next/font/google";
import "./globals.css";

const fell = IM_Fell_English({ weight: "400", subsets: ["latin"], variable: "--font-fell" });
const garamond = EB_Garamond({ subsets: ["latin"], variable: "--font-garamond" });

export const metadata: Metadata = {
  title: "Jack of Peculiar Trades",
  description: "Master of none. Assessed on all. A coaching guild for useless skills.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fell.variable} ${garamond.variable}`}>
      <body>
        {children}
        <footer>Est. whenever. Assessed by microphone only. No audio leaves your device.</footer>
      </body>
    </html>
  );
}
