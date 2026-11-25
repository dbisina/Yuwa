import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Manrope } from "next/font/google";
import "./globals.css";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import Smooth from "@/components/Smooth";
import { Ld, localBusinessLd } from "@/lib/seo";
import { site } from "@/content/site";

const serif = Cormorant_Garamond({ subsets: ["latin"], style: ["normal", "italic"], weight: ["400", "500", "600"], variable: "--font-cormorant", display: "swap" });
const sans = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: "Yuwa Hair World | Braids, Hair & Beauty in Adelaide", template: "%s | Yuwa Hair World" },
  description: "Braids, cornrows, installs and makeup in Adelaide. Browse the full service menu with prices and durations, then book online.",
  openGraph: { siteName: site.name, locale: "en_AU", type: "website" },
};
export const viewport: Viewport = { themeColor: "#fffcfa" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-AU" className={`${serif.variable} ${sans.variable}`}>
      <body>
        <a href="#main" className="label fixed left-3 top-3 z-[100] -translate-y-20 bg-ink px-4 py-3 text-porcelain focus:translate-y-0">Skip to content</a>
        <Smooth />
        <Nav />
        <main id="main">{children}</main>
        <Footer />
        <Ld data={localBusinessLd()} />
      </body>
    </html>
  );
}
