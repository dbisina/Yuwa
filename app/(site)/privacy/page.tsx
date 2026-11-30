import LegalPage from "@/components/LegalPage";
import { getContent } from "@/lib/content";
import { meta } from "@/lib/seo";

export const generateMetadata = () => meta("Privacy Policy", "What Yuwa Hair World collects when you book, why, and your choices.", "/privacy", { noindex: getContent().legal.draft });

export default function Privacy() {
  return <LegalPage which="privacy" />;
}
