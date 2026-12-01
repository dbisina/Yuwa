import LegalPage from "@/components/LegalPage";
import { getContent } from "@/lib/content";
import { meta } from "@/lib/seo";

export const generateMetadata = async () => await meta("Terms & Conditions", "Booking fee, cancellation, rescheduling and other terms for Yuwa Hair World.", "/terms", { noindex: (await getContent()).legal.draft });

export default function Terms() {
  return <LegalPage which="terms" />;
}
