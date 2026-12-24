import type { Metadata } from "next";
import { Cormorant_Garamond, Jost, Caveat } from "next/font/google";
import { Splash } from "@/components/splash";
import { PageTransition } from "@/components/page-transition";
import "./globals.css";

const splashSeenScript = `try{if(sessionStorage.getItem('dt:splash-seen'))document.documentElement.classList.add('splash-seen')}catch(e){}`;

const display = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  style: ["normal", "italic"],
  variable: "--font-display",
  display: "swap",
});

const sans = Jost({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-sans",
  display: "swap",
});

const hand = Caveat({
  subsets: ["latin"],
  weight: ["500"],
  variable: "--font-hand",
  display: "swap",
});

export const metadata: Metadata = {
  title: "distrac.t — a little garden of vintage treasures",
  description:
    "Hand-painted bangles, beaded purses, charm necklaces and outfits — each found, sketched into the collection and sent to just one home.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${sans.variable} ${hand.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: splashSeenScript }} />
      </head>
      <body>
        <Splash />
        <PageTransition>{children}</PageTransition>
      </body>
    </html>
  );
}
