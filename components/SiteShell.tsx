// The frame around every public page: navigation, footer and the saved content.
import { ContentProvider } from "./Content";
import Footer from "./Footer";
import Nav from "./Nav";
import Smooth from "./Smooth";
import { clientContent, getContent } from "@/lib/content";
import { Ld, localBusinessLd } from "@/lib/seo";

export default async function SiteShell({ children }: { children: React.ReactNode }) {
  const content = await getContent();
  return (
    <ContentProvider value={clientContent(content)}>
      <a href="#main" className="label fixed left-3 top-3 z-[100] -translate-y-24 rounded-full bg-ink px-4 py-3 text-porcelain focus:translate-y-0">Skip to content</a>
      <Smooth />
      <Nav />
      <main id="main">{children}</main>
      <Footer />
      <Ld data={localBusinessLd(content)} />
    </ContentProvider>
  );
}
