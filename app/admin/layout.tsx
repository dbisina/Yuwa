import type { Metadata } from "next";
import Shell from "@/components/crm/Shell";

export const metadata: Metadata = { title: "Yuwa studio", robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <Shell>{children}</Shell>;
}
