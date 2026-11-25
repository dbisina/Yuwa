import LegalPage from "@/components/LegalPage";
import { legalIsDraft, terms } from "@/content/legal";
import { meta } from "@/lib/seo";

export const metadata = meta("Terms & Conditions", "Booking fee, cancellation, rescheduling and other terms for Yuwa Hair World.", "/terms", { noindex: legalIsDraft });

export default function Terms() {
  return <LegalPage doc={terms} other={{ href: "/privacy", label: "Privacy policy" }} />;
}
