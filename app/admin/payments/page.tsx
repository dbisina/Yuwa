"use client";
import Link from "next/link";
import { useState } from "react";
import { Card, Empty, Field, input, Loading, money, shortDate, Title, useApi } from "@/components/crm/ui";
import type { Entry } from "@/lib/store";

type Ledger = { from: string; to: string; total: number; byMethod: Record<string, number>; byKind: Record<string, number>; entries: (Entry & { date: string; name: string; service: string })[] };
const kinds: Record<string, string> = { fee: "Booking fees", full: "Paid in full online", balance: "Taken in person", refund: "Refunds" };
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export default function Payments() {
  const [range, setRange] = useState({ from: "", to: "" });
  const query = new URLSearchParams(Object.entries(range).filter(([, v]) => v)).toString();
  const { data, error } = useApi<Ledger>(`payments?${query}`);
  if (!data) return <Loading error={error} />;
  return (
    <>
      <Title sub={`${shortDate(data.from)} to ${shortDate(data.to)}`}
        actions={<a className="press inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-sm font-bold text-porcelain" href={`/api/crm/payments.csv?from=${data.from}&to=${data.to}`}>Download spreadsheet</a>}>Payments</Title>
      <div className="flex flex-wrap gap-3">
        <Field label="From"><input type="date" className={input} value={data.from} onChange={(e) => setRange({ from: e.target.value, to: data.to })} /></Field>
        <Field label="To"><input type="date" className={input} value={data.to} onChange={(e) => setRange({ from: data.from, to: e.target.value })} /></Field>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <div className="on-rose rounded-3xl bg-rose p-6 text-white"><p className="label">Net received</p><p className="display mt-2 text-5xl">{money(data.total)}</p></div>
        {([["By type", data.byKind, kinds], ["By method", data.byMethod, null]] as const).map(([title, group, names]) => (
          <Card key={title} title={title}>
            {Object.keys(group).length === 0 ? <p className="text-sm text-muted">Nothing yet.</p> : (
              <dl className="space-y-1 text-sm">{Object.entries(group).map(([k, v]) => <div key={k} className="flex justify-between"><dt>{names?.[k] ?? cap(k)}</dt><dd className="font-bold">{money(v)}</dd></div>)}</dl>
            )}
          </Card>
        ))}
      </div>
      {data.entries.some((e) => e.method === "test") && <p className="rounded-2xl bg-butter px-4 py-3 text-sm font-semibold">Entries marked &quot;test&quot; are pretend payments made while Stripe isn&apos;t connected.</p>}
      <Card title="Every transaction">
        {data.entries.length === 0 ? <Empty>No payments in these dates.</Empty> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] text-sm">
              <thead><tr className="text-left"><th className="py-2">Date</th><th>Booking</th><th>Type</th><th>Method</th><th className="text-right">Amount</th></tr></thead>
              <tbody>{data.entries.map((e) => (
                <tr key={e.id} className="border-t hair">
                  <td className="py-2">{shortDate(e.date)}</td>
                  <td><Link className="underline" href={`/admin/bookings/${e.ref}`}>{e.ref}</Link> {e.name}</td>
                  <td>{cap(e.kind)}</td><td>{cap(e.method)}</td>
                  <td className={`text-right font-bold tabular-nums ${e.cents < 0 ? "text-rose" : ""}`}>{money(e.cents)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
