"use client";
import { useMe } from "@/components/crm/Shell";
import { BookingList, Card, LinkButton, Loading, money, shortDate, Title, useApi, type Options, type Row } from "@/components/crm/ui";

type Overview = { today: Row[]; upcoming: Row[]; unmarked: Row[]; monthCents?: number; newEnquiries?: number; failedRefunds?: Row[]; todo?: string[] };

export default function Today() {
  const me = useMe();
  const { data, error } = useApi<Overview>("overview");
  const { data: options } = useApi<Options>("options");
  if (!data || !options) return <Loading error={error} />;
  const owner = me.role === "owner";
  const stats: [string, string | number][] = [["Today", data.today.length], ["Next 7 days", data.upcoming.length],
    ...(owner ? [["Taken this month", money(data.monthCents!)], ["New messages", data.newEnquiries!]] as [string, string | number][] : [])];
  return (
    <>
      <Title sub={shortDate(options.today)} actions={<LinkButton href="/admin/bookings/new">New booking</LinkButton>}>Hi, {me.name.split(" ")[0]}</Title>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map(([label, value], i) => (
          <div key={label} className={`rounded-3xl p-5 ${["bg-blush", "bg-butter", "bg-pink", "bg-dusty"][i]}`}>
            <dt className="label">{label}</dt><dd className="display mt-2 text-4xl">{value}</dd>
          </div>
        ))}
      </dl>
      {!!data.failedRefunds?.length && <Card title="Refunds that need attention" className="ring-2 ring-rose"><BookingList bookings={data.failedRefunds} /></Card>}
      <Card title="Today"><BookingList bookings={data.today} staff={options.staff} empty="Nothing booked today." /></Card>
      {data.unmarked.length > 0 && <Card title="Past appointments to mark as completed or no-show"><BookingList bookings={data.unmarked} staff={options.staff} /></Card>}
      <Card title="Coming up"><BookingList bookings={data.upcoming} staff={options.staff} empty="Nothing in the next 7 days." /></Card>
      {!!data.todo?.length && <Card title="Before you launch"><ul className="list-disc space-y-2 pl-5 text-sm">{data.todo.map((t) => <li key={t}>{t}</li>)}</ul></Card>}
    </>
  );
}
