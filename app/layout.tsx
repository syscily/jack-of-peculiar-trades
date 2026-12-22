import type { Metadata } from "next";
import { EB_Garamond, IM_Fell_English } from "next/font/google";
import "./globals.css";

const display = IM_Fell_English({ weight: "400", subsets: ["latin"], variable: "--font-fell" });
const body = EB_Garamond({ subsets: ["latin"], variable: "--font-garamond" });

export const metadata: Metadata = {
  title: "Jack of Peculiar Trades",
  description: "Master of none. Assessed on all. Get one laugh without smiling professionally graded.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
