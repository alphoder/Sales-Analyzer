"use client";
import { Check, Clock, X } from "lucide-react";
import { useState } from "react";
import { diff } from "@/lib/approvals";
import type { Change } from "@/lib/types";
import { Head, useStore } from "./shell";

const when = (at: number) => new Date(at).toLocaleString([], { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const what = (c: Change) => (c.facts !== undefined ? "Product facts" : "Scoring rules");

/** Tells a manager where their latest change stands. */
export function ChangeStatus({ kind }: { kind: "facts" | "rubric" }) {
  const { me, changes } = useStore(), last = changes?.find((c) => c.by === me.name && c[kind] !== undefined);
  if (me.role !== "manager") return null;
  const text = last?.status === "waiting" ? `Your change from ${when(last.at)} is waiting for an admin. The current version stays in use until then.`
    : last ? `An admin ${last.status} your change from ${when(last.at)}.` : "An admin must approve your changes before they are used.";
  return <p className="note" role="status">{last?.status === "approved" ? <Check size={16} /> : last?.status === "rejected" ? <X size={16} /> : <Clock size={16} />}{text}</p>;
}

export function Approvals() {
  const { changes = [], facts, rubric, me, post, toast } = useStore(), [busy, setBusy] = useState("");
  const waiting = changes.filter((c) => c.status === "waiting"), done = changes.filter((c) => c.status !== "waiting");
  const decide = async (c: Change, approve: boolean) => {
    setBusy(c.id);
    try { await post("/api/rules", { decide: c.id, approve, by: me.id }); toast(approve ? `${what(c)} updated.` : "Change rejected. Nothing was updated."); } catch (e) { toast((e as Error).message); }
    setBusy("");
  };
  return (
    <>
      <Head title="Approvals" sub="Changes from managers. Nothing is used until you approve it." />
      <div className="stack">
        {waiting.map((c) => { const d = diff({ facts, rubric }, c); return (
          <div className="card stack" key={c.id}>
            <div className="row between"><div><h2>{what(c)}</h2><p className="mute">{c.by}, {when(c.at)}</p></div>
              <div className="row"><button className="btn" disabled={!!busy} onClick={() => decide(c, false)}><X size={14} />Reject</button><button className="btn primary" disabled={!!busy} onClick={() => decide(c, true)}><Check size={14} />Approve</button></div></div>
            {d.removed.length > 0 && <div className="said"><b>Now</b>{d.removed.map((l, i) => <p key={i}>{l}</p>)}</div>}
            {d.added.length > 0 && <div className="better"><b>Would become</b>{d.added.map((l, i) => <p key={i}>{l}</p>)}</div>}
            {!d.removed.length && !d.added.length && <p className="mute">Only the order or spacing is different from the version in use.</p>}
          </div>); })}
        {!waiting.length && <p className="card mute">Nothing is waiting for you.</p>}
        {done.length > 0 && <div className="card"><h2>Decided</h2>{done.map((c) => <div className="item row between" key={c.id}><span>{what(c)}, {c.by}, {when(c.at)}</span><span className={`tag ${c.status === "approved" ? "good" : "hot"}`}>{c.status === "approved" ? "Approved" : "Rejected"}</span></div>)}</div>}
      </div>
    </>
  );
}
