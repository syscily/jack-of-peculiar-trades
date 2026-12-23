import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import "./globals.css";

const sans = IBM_Plex_Sans({ weight: ["400", "500", "600", "700"], subsets: ["latin"], variable: "--font-plex-sans" });
const mono = IBM_Plex_Mono({ weight: ["400", "500"], subsets: ["latin"], variable: "--font-plex-mono" });

const title = "Laughing Without Smiling Laboratory";
const description = "This lab trains exactly one trade: laughing without smiling.";
const preview = {
  url: "/preview.png",
  width: 1200,
  height: 630,
  alt: `${title}. 1: Allow camera and microphone. 2: Laugh for 5 seconds, mouth level. 3: Receive your results.`,
};

export const metadata: Metadata = {
  metadataBase: new URL("https://jack-of-peculiar-trades.vercel.app"),
  title,
  description,
  openGraph: { type: "website", url: "/", siteName: title, title, description, images: [preview] },
  twitter: { card: "summary_large_image", title, description, images: [preview] },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
