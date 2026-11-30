"use client";
import Link from "next/link";
import { Loading, Title, useApi } from "@/components/crm/ui";

type Item = { key: string; title: string; group: string; edited: boolean };
const groups: [string, string, string][] = [
  ["Pages", "Website pages", "bg-blush"], ["Catalogue", "Services, photos and articles", "bg-butter"], ["Studio", "Business, booking rules and legal", "bg-dusty"], ["App", "Mobile app", "bg-pink"],
];

export default function ContentList() {
  const { data, error } = useApi<{ docs: Item[] }>("content");
  if (!data) return <Loading error={error} />;
  return (
    <>
      <Title sub="Changes show on the website straight away, and in the app the next time it is opened.">Website &amp; app</Title>
      {groups.map(([group, label, tone]) => (
        <section key={group}>
          <h2 className="display mb-3 text-2xl">{label}</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.docs.filter((d) => d.group === group).map((d) => (
              <li key={d.key}>
                <Link href={`/admin/content/${d.key}`} className={`press flex h-full min-h-28 flex-col justify-between rounded-3xl p-5 ${tone}`}>
                  <span className="poster text-4xl">{d.title}</span>
                  <span className="text-xs font-bold">{d.edited ? "Edited by you" : "Starting content"} · Edit →</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
