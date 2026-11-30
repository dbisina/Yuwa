"use client";
// Sign-in, first-time setup, and the menu around every CRM screen.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, Button, Card, Field, input, Loading, useAction } from "./ui";

export type Me = { id: string; name: string; email: string; role: "owner" | "stylist"; canTakePayments: boolean };
type State = { setup: boolean; setupKeyInEnv: boolean; user: Me | null };
const Ctx = createContext<Me | null>(null);
export const useMe = () => useContext(Ctx)!;

const menu: [string, string, boolean?][] = [
  ["/admin", "Today"], ["/admin/calendar", "Calendar"], ["/admin/bookings", "Bookings"], ["/admin/clients", "Clients"],
  ["/admin/payments", "Payments", true], ["/admin/team", "Team & hours"], ["/admin/content", "Website & app", true], ["/admin/photos", "Photos", true], ["/admin/enquiries", "Messages", true],
];

export default function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [state, setState] = useState<State | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(() => api<State>("me").then(setState).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    window.addEventListener("crm:signed-out", load);
    return () => window.removeEventListener("crm:signed-out", load);
  }, [load]);

  if (!state) return <div className="p-10"><Loading error={error} /></div>;
  const me = state.user;
  if (!me) return <SignIn state={state} onDone={load} />;
  const links = menu.filter(([, , owner]) => !owner || me.role === "owner");
  const here = (href: string) => (href === "/admin" ? path === href : path.startsWith(href));
  return (
    <Ctx.Provider value={me}>
      <div className="min-h-screen lg:grid lg:grid-cols-[15rem_1fr]">
        <aside className="on-rose bg-rose text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:justify-between">
          <div>
            <p className="poster px-5 pt-4 text-4xl lg:pt-6 lg:text-5xl">Yuwa <span className="text-butter">studio</span></p>
            <nav aria-label="Studio" className="flex gap-1 overflow-x-auto p-3 lg:mt-3 lg:flex-col">
              {links.map(([href, label]) => (
                <Link key={href} href={href} aria-current={here(href) ? "page" : undefined}
                  className={`press flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm font-bold ${here(href) ? "bg-porcelain text-berry" : "hover:bg-berry"}`}>{label}</Link>
              ))}
            </nav>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 pb-4 text-sm">
            <span><strong>{me.name}</strong> · {me.role}</span>
            <span className="flex gap-4">
              <a href="/" target="_blank" className="link-u min-h-9 py-2">View site</a>
              <button className="link-u min-h-9" onClick={() => api("logout", "POST", {}).finally(load)}>Sign out</button>
            </span>
          </div>
        </aside>
        <main className="mx-auto w-full min-w-0 max-w-[1200px] space-y-6 p-4 pb-24 md:p-8">{children}</main>
      </div>
    </Ctx.Provider>
  );
}

function SignIn({ state, onDone }: { state: State; onDone: () => void }) {
  const { busy, run, note } = useAction();
  const [f, setF] = useState({ key: "", name: "", email: "", password: "" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const submit = (e: React.FormEvent) => { e.preventDefault(); run(async () => { await api(state.setup ? "setup" : "login", "POST", f); onDone(); }, ""); };
  return (
    <div className="on-rose flex min-h-screen items-center justify-center bg-rose p-4">
      <Card className="w-full max-w-md text-ink">
        <p className="poster text-6xl text-rose">Yuwa studio</p>
        <p className="mb-5 mt-1 text-muted">{state.setup ? "Create the owner account. This happens once." : "Sign in to manage bookings, money and the website."}</p>
        <form onSubmit={submit} className="space-y-4">
          {state.setup && (
            <>
              <Field label="Setup key" help={state.setupKeyInEnv ? "The ADMIN_TOKEN value set on the server." : "Open the file data/setup-key.txt on the server and paste what's inside."}>
                <input required className={input} value={f.key} onChange={set("key")} autoComplete="off" />
              </Field>
              <Field label="Your name"><input required className={input} value={f.name} onChange={set("name")} autoComplete="name" /></Field>
            </>
          )}
          <Field label="Email"><input required type="email" className={input} value={f.email} onChange={set("email")} autoComplete="username" /></Field>
          <Field label="Password" help={state.setup ? "At least 10 characters." : "Forgotten it? The owner can set a new one under Team & hours."}>
            <input required type="password" minLength={state.setup ? 10 : 1} className={input} value={f.password} onChange={set("password")} autoComplete={state.setup ? "new-password" : "current-password"} />
          </Field>
          {note}
          <Button type="submit" disabled={busy} className="w-full">{busy ? "Working…" : state.setup ? "Create account" : "Sign in"}</Button>
        </form>
      </Card>
    </div>
  );
}
