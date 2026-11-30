import Link from "next/link";
import SiteShell from "@/components/SiteShell";

export default function NotFound() {
  return (
    <SiteShell>
      <div className="mx-auto max-w-[1500px] px-5 pt-48 md:px-10">
        <h1 className="display text-[clamp(4rem,14vw,12rem)]">Not <em>found.</em></h1>
        <Link href="/" className="label link-u mt-8 inline-block pb-1">Back home →</Link>
      </div>
    </SiteShell>
  );
}
