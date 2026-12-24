"use client";
import { PhoneForwarded, UserCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Head, LeadTag, nameOf, useStore } from "@/components/shell";
import { WhatsApp } from "@/components/whatsapp";
import { segmentOf, SEGMENTS, type Segment } from "@/lib/agent";
import { verdict } from "@/lib/rows";
import type { Call } from "@/lib/types";
import { FREE_SERVICE, GUIDE, monthlyCost, RATES, RATES_FROM, rupees } from "@/lib/waba";

const TYPES = [
  [UserCheck, "Existing customers", "They already have a policy. We help first, then give them options to explore more."],
  [PhoneForwarded, "New customers, after a call", "Each gets a message built from their call, to win them over."],
] as const;
const quality = (c: Call) => (verdict(c.analysis!).pass ? "good call" : "bad call");
const NEW: Segment[] = ["hot", "warm", "cold", "not_interested"];

export default function Page() {
  const { calls, me } = useStore(), [kind, setKind] = useState<Segment>(), [id, setId] = useState("");
  const of = (s: Segment) => calls.filter((c) => c.status === "done" && c.analysis && c.lead && segmentOf(c) === s), has = NEW.filter((s) => of(s).length);
  const shown = kind ?? (has.includes("warm") ? "warm" : has[0] ?? "existing"), isNew = shown !== "existing";
  const group = of(shown), call = group.find((c) => c.id === id) ?? group[0];
  return (
    <>
      <Head title="WhatsApp" sub={me.role === "caller" ? "Your customers on WhatsApp, and what the AI is doing with each one." : "The AI messages each customer by type. Prices, claims and complaints wait for a person."} />
      <div className="two" role="radiogroup" aria-label="Customer type" style={{ marginBottom: 20 }}>{TYPES.map(([Icon, title, text], i) => (
        <button key={title} role="radio" aria-checked={isNew === !!i} className="card mode" onClick={() => { if (isNew !== !!i) setKind(i ? has[0] ?? "warm" : "existing"); }}><span className="tile"><Icon size={20} /></span><span><b>{title}</b><span className="mute">{text}</span></span></button>))}
      </div>
      <div className="card">
        {isNew && has.length > 0 && <div className="tabs" role="tablist" aria-label="Interest after the call">{has.map((s) => <button key={s} role="tab" aria-selected={s === shown} onClick={() => setKind(s)}>{SEGMENTS[s].name}</button>)}</div>}
        {call ? <><div className="row between" style={{ marginBottom: 20 }}>
          <div className="row"><h2>{nameOf(call)}</h2>{!isNew ? <span className="tag good">Customer</span> : <LeadTag lead={call.lead!.category} />}<Link className="btn sm" href={`/calls/${call.id}`}>Open call</Link></div>
          {group.length > 1 && (group.length < 5 ? <div className="row" role="group" aria-label="Customer">{group.map((c) => <button key={c.id} className="btn sm pickc" aria-pressed={c.id === call.id} onClick={() => setId(c.id)}>{nameOf(c)}<span className="mute">{quality(c)}</span></button>)}</div>
            : <select className="in" style={{ width: "auto" }} aria-label="Customer" value={call.id} onChange={(e) => setId(e.target.value)}>{group.map((c) => <option key={c.id} value={c.id}>{nameOf(c)}, {quality(c)}</option>)}</select>)}
        </div>
        <WhatsApp key={call.id} call={call} wide /></> : <p className="mute">No customers of this type yet.</p>}
      </div>
      <Costs />
    </>
  );
}

function Costs() {
  const [n, setN] = useState({ customers: 10000, replies: 3, numbers: 1 }), m = monthlyCost(n.customers, n.replies, n.numbers);
  const Num = ({ k, text, max }: { k: keyof typeof n; text: string; max: number }) => <label className="field">{text}<input className="in" type="number" min={k === "numbers" ? 1 : 0} max={max} value={n[k]} onChange={(e) => setN({ ...n, [k]: Math.min(max, Math.max(0, Math.floor(Number(e.target.value) || 0))) })} /></label>;
  return (
    <div className="two" style={{ marginTop: 20 }}>
      <div className="card"><h2>Which category is a message in?</h2><p className="mute" style={{ margin: "4px 0 10px" }}>The app labels every message by these rules. Meta has the final say on templates and can move one to Marketing.</p>
        <div className="scroll"><table><thead><tr><th>Category</th><th>When it applies</th><th className="num">Each</th></tr></thead><tbody>{GUIDE.map((g) => <tr key={g.category}><td><b>{g.name}</b></td><td>{g.when}<br /><span className="small mute">{g.example}</span></td><td className="num">{rupees(RATES[g.category], 4)}</td></tr>)}</tbody></table></div>
        <p className="small mute" style={{ marginTop: 10 }}>Meta&apos;s INR rates for India from {RATES_FROM}, before GST and any provider fee. You pay only for delivered messages. The first {FREE_SERVICE.toLocaleString("en-IN")} service messages a month on each number are free.</p></div>
      <div className="card stack"><h2>Monthly cost</h2><div className="grid">{Num({ k: "customers", text: "Customers messaged", max: 10_000_000 })}{Num({ k: "replies", text: "Replies to each", max: 100 })}{Num({ k: "numbers", text: "WhatsApp numbers", max: 1000 })}</div>
        <dl style={{ gridTemplateColumns: "1fr auto" }}><dt>First messages, Marketing: {n.customers.toLocaleString("en-IN")}</dt><dd className="num">{rupees(m.marketing)}</dd><dt>Replies, Service: {m.service.toLocaleString("en-IN")}, of which {m.billed.toLocaleString("en-IN")} billed</dt><dd className="num">{rupees(m.serviceCost)}</dd><dt><b>Total paid to Meta</b></dt><dd className="num"><b>{rupees(m.total)}</b></dd><dt>With 18% GST</dt><dd className="num">{rupees(m.total * 1.18)}</dd></dl>
        <p className="small mute">Assumes each reply goes out within 24 hours of the customer&apos;s message.</p></div>
    </div>
  );
}
