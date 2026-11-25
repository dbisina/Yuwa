import type { Metadata, Viewport } from "next";
import { Figtree, Fraunces, League_Gothic } from "next/font/google";
import "./globals.css";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import Smooth from "@/components/Smooth";
import { Ld, localBusinessLd } from "@/lib/seo";
import { site } from "@/content/site";

const serif = Fraunces({ subsets: ["latin"], style: ["normal", "italic"], axes: ["SOFT", "WONK", "opsz"], variable: "--font-fraunces", display: "swap" });
const poster = League_Gothic({ subsets: ["latin"], variable: "--font-league", display: "swap" });
const sans = Figtree({ subsets: ["latin"], variable: "--font-figtree", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: "Yuwa Hair World | Braids, Hair & Beauty in Adelaide", template: "%s | Yuwa Hair World" },
  description: "Braids, cornrows, installs and makeup in Adelaide. Browse the full service menu with prices and durations, then book online.",
  openGraph: { siteName: site.name, locale: "en_AU", type: "website" },
};
export const viewport: Viewport = { themeColor: "#c81e66" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-AU" className={`${serif.variable} ${poster.variable} ${sans.variable}`}>
      <body suppressHydrationWarning>{/* browser extensions add attributes to body */}
        <a href="#main" className="label fixed left-3 top-3 z-[100] -translate-y-24 rounded-full bg-ink px-4 py-3 text-porcelain focus:translate-y-0">Skip to content</a>
        <Smooth />
        <Nav />
        <main id="main">{children}</main>
        <Footer />
        <Ld data={localBusinessLd()} />
      </body>
    </html>
  );
}
