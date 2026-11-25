import LegalPage from "@/components/LegalPage";
import { legalIsDraft, privacy } from "@/content/legal";
import { meta } from "@/lib/seo";

export const metadata = meta("Privacy Policy", "What Yuwa Hair World collects when you book, why, and your choices.", "/privacy", { noindex: legalIsDraft });

export default function Privacy() {
  return <LegalPage doc={privacy} other={{ href: "/terms", label: "Terms & conditions" }} />;
}
