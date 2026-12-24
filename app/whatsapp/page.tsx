"use client";
import { PhoneForwarded, UserCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Head, LeadTag, nameOf, useStore } from "@/components/shell";
import { WhatsApp } from "@/components/whatsapp";
import { segmentOf, SEGMENTS, type Segment } from "@/lib/agent";
import { verdict } from "@/lib/rows";
import type { Call } from "@/lib/types";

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
    </>
  );
}
