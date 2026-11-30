import LegalPage from "@/components/LegalPage";
import { getContent } from "@/lib/content";
import { meta } from "@/lib/seo";

export const generateMetadata = () => meta("Terms & Conditions", "Booking fee, cancellation, rescheduling and other terms for Yuwa Hair World.", "/terms", { noindex: getContent().legal.draft });

export default function Terms() {
  return <LegalPage which="terms" />;
}
