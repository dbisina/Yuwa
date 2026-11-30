import SiteShell from "@/components/SiteShell";

// Content comes from the CRM, so pages are built for each visit and show changes straight away.
export const dynamic = "force-dynamic";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return <SiteShell>{children}</SiteShell>;
}
