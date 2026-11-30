"use client";
import { api, Button, Card, Empty, Loading, Title, useAction, useApi } from "@/components/crm/ui";
import type { Enquiry } from "@/lib/store";

export default function Enquiries() {
  const { data, error, reload } = useApi<{ enquiries: Enquiry[] }>("enquiries");
  const act = useAction();
  if (!data) return <Loading error={error} />;
  const waiting = data.enquiries.filter((e) => !e.handled).length;
  return (
    <>
      <Title sub={`${waiting} waiting for a reply`}>Messages</Title>
      {act.note}
      {data.enquiries.length === 0 ? <Empty>Messages from the website&apos;s contact form appear here.</Empty> : data.enquiries.map((e) => (
        <Card key={e.id} className={e.handled ? "opacity-60" : ""}>
          <p className="font-bold">{e.name} · <a className="underline" href={`mailto:${e.email}?subject=Your%20message%20to%20Yuwa`}>{e.email}</a></p>
          <p className="text-xs text-muted">{new Date(e.at).toLocaleString("en-AU")}</p>
          <p className="mt-3 whitespace-pre-wrap break-words">{e.message}</p>
          <Button small tone="ghost" className="mt-3" disabled={act.busy} onClick={() => act.run(async () => { await api(`enquiries/${e.id}`, "PATCH", { handled: !e.handled }); await reload(); }, "Updated.")}>{e.handled ? "Mark as waiting" : "Mark as handled"}</Button>
        </Card>
      ))}
    </>
  );
}
