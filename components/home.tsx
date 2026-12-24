"use client";
import { ArrowRight, CalendarCheck, Dumbbell, LifeBuoy, MessageCircle, PhoneCall, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { atRisk, iso, stats, WHEN_ORDER, type Row } from "@/lib/rows";
import { tasks } from "./calendar";
import { LeadTag, useStore } from "./shell";
import { useFiltered } from "./table";

type Job = [href: string, icon: LucideIcon, count: number | null, title: string, text: string];
/** The few things worth doing now. Every number matches the list its button opens. */
export function Jobs() {
  const { me, calls } = useStore(), { rows, base } = useFiltered(), today = iso(Date.now());
  const callNow = rows.filter((r) => r.stage !== "Won" && r.when === "now").length;
  const late = tasks(rows).filter((t) => !t.done && t.due_date && t.due_date < today).length;
  const chats = calls.filter((c) => c.status === "done" && c.draft && !c.optedOut && c.lead?.category !== "not_interested").length;
  const all = Object.groupBy(base, (r) => r.caller), help = Object.entries(Object.groupBy(rows, (r) => r.caller)).filter(([n, r]) => atRisk(stats(r!, all[n]))).length;
  const jobs: Job[] = [
    me.role === "caller" ? ["/leads", Users, null, "See my customers", "Everyone you have talked to."] : ["/reapproach", PhoneCall, callNow, "Call these people", "They are ready to talk now."],
    ["/followups", CalendarCheck, late, "Keep late promises", "We said we would, but have not yet."],
    ["/whatsapp", MessageCircle, chats, "Send WhatsApp", "Messages are written and ready."],
    me.role === "caller" ? ["/loop", Dumbbell, null, "Practise", "Get better at one thing today."] : ["/team?show=help", LifeBuoy, help, "Help these callers", "Their calls are not going well."],
  ];
  return (
    <section aria-labelledby="jobs"><h2 id="jobs" className="big">What do you want to do?</h2>
      <div className="jobs">{jobs.map(([href, Icon, n, title, text]) => <Link key={title} href={href} className={`card job ${n === 0 ? "clear" : ""}`}><span className="tile"><Icon size={26} /></span>
        <span className="grow"><b>{title}</b><span className="mute">{n === 0 ? "All done. Nothing is waiting." : text}</span></span>{n !== null && n > 0 && <strong>{n}</strong>}<ArrowRight size={20} className="mute" /></Link>)}</div></section>
  );
}

/** One customer, why to call them, and the first words to say. */
export function NextCall({ rows }: { rows: Row[] }) {
  const r = rows.filter((x) => !["Won", "Lost"].includes(x.stage) && x.when !== "never").sort((a, b) => Number(!!b.id) - Number(!!a.id) || WHEN_ORDER.indexOf(a.when) - WHEN_ORDER.indexOf(b.when) || b.leadScore - a.leadScore)[0];
  if (!r) return <section className="card nextcall"><h2>Nobody is waiting for a call</h2><p>Add a call to find your next customer.</p><Link className="btn primary" href="/new">Add a call</Link></section>;
  return (
    <section className="card nextcall"><p className="mute">Call this person next</p>
      <div className="row"><h2>{r.customer}</h2><LeadTag lead={r.lead} />{!r.id && <span className="small mute">Sample</span>}</div>
      <p>{r.whenWhy}</p>
      {r.opening && <div className="better"><b>Start by saying</b>“{r.opening}”</div>}
      <div className="row">{r.id && <Link className="btn primary" href={`/calls/${r.id}`}>See their call<ArrowRight size={16} /></Link>}<Link className="btn" href="/reapproach">See everyone to call</Link></div></section>
  );
}

/** Graphs and tables, one press away so the page starts simple. */
export const Fold = ({ title, children }: { title: string; children: React.ReactNode }) => <details className="fold"><summary>{title}</summary><div>{children}</div></details>;
