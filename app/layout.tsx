import type { Metadata, Viewport } from "next";
import { Figtree, Fraunces, League_Gothic } from "next/font/google";
import "./globals.css";
import { getContent } from "@/lib/content";

const serif = Fraunces({ subsets: ["latin"], style: ["normal", "italic"], axes: ["SOFT", "WONK", "opsz"], variable: "--font-fraunces", display: "swap" });
const poster = League_Gothic({ subsets: ["latin"], variable: "--font-league", display: "swap" });
const sans = Figtree({ subsets: ["latin"], variable: "--font-figtree", display: "swap" });

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { site, home } = await getContent();
  return {
    metadataBase: new URL(site.url),
    title: { default: home.seoTitle, template: `%s | ${site.name}` },
    description: home.seoDescription,
    openGraph: { siteName: site.name, locale: "en_AU", type: "website" },
  };
}
export const viewport: Viewport = { themeColor: "#c81e66" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-AU" className={`${serif.variable} ${poster.variable} ${sans.variable}`}>
      <body suppressHydrationWarning>{/* browser extensions add attributes to body */}
        {children}
      </body>
    </html>
  );
}
