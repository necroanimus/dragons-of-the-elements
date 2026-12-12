import type { Metadata } from "next";
import { Cinzel, Outfit, Spectral } from "next/font/google";
import "./globals.css";
import { MusicPlayer } from "@/components/MusicPlayer";

const outfit = Outfit({ subsets: ["latin"], variable: "--font-outfit" });
const cinzel = Cinzel({ subsets: ["latin"], weight: ["500", "700"], variable: "--font-cinzel" });
const spectral = Spectral({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-spectral",
});

export const metadata: Metadata = {
  title: {
    default: "Dragons of the Elements",
    template: "%s · Dragons of the Elements",
  },
  description:
    "An AI Game Master for Charles Fuentes's Dragons of the Elements. Play in the Tree of the Granted. Attempt anything.",
};

export const dynamic = "force-dynamic";

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${outfit.variable} ${cinzel.variable} ${spectral.variable}`}>
      <body>
        {children}
        <MusicPlayer />
      </body>
    </html>
  );
}
