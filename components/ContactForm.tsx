"use client";
import { useState } from "react";

export default function ContactForm() {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [msg, setMsg] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setState("sending");
    const body = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const r = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json();
      setMsg(j.message); setState(r.ok ? "sent" : "error");
    } catch { setMsg("Something went wrong. Please try again or book a consultation."); setState("error"); }
  }

  const f = "mt-2 block w-full min-h-12 border-b border-ink/40 bg-transparent py-3 text-base outline-none transition-colors focus:border-rose";
  if (state === "sent") return <p role="status" className="display text-4xl">{msg}</p>;
  return (
    <form onSubmit={onSubmit} className="space-y-8" noValidate={false}>
      <label className="label block">Name<input name="name" required autoComplete="name" className={f} /></label>
      <label className="label block">Email<input name="email" type="email" required autoComplete="email" className={f} /></label>
      <label className="label block">Message<textarea name="message" required rows={4} className={f} /></label>
      <input name="company" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden /> {/* honeypot */}
      <button disabled={state === "sending"} className="label press min-h-12 rounded-full bg-ink px-8 text-porcelain transition-colors hover:bg-rose disabled:opacity-50">{state === "sending" ? "Sending…" : "Send message"}</button>
      <p className="text-xs text-muted">We use your details to reply. See our <a href="/privacy" className="underline">privacy policy</a>.</p>
      {state === "error" && <p role="alert" className="text-sm text-rose">{msg}</p>}
    </form>
  );
}
