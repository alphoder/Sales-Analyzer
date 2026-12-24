"use client";
import Link from "next/link";
import { stats, timeline } from "@/lib/rows";
import { ROLES, type Role } from "@/lib/types";
import { Bars, CallsOverTime, ScoreOverTime, tally } from "../charts";
import { busy, Head, useStore } from "../shell";

export function AdminDashboard() {
  const { calls, people, rows } = useStore(), failed = calls.filter((c) => c.status === "error"), f = { period: "30" };
  const time = timeline(rows, f, Date.now()), recent = time.flatMap((t) => t.rows), s = stats(recent);
  const floors = Object.entries(Object.groupBy(recent, (r) => r.floor || "No floor")).map(([n, r]) => [n, Math.round(r!.reduce((x, c) => x + c.minutes, 0))] as [string, number]);
  return (
    <>
      <Head title="System health" sub="Processing, minutes and people over the last 30 days, with sample calls included." />
      <div className="grid four" style={{ marginBottom: 20 }}>{[["Dials", s.dials.toLocaleString("en-IN")], ["Calls analysed", s.calls], ["Minutes analysed", Math.round(recent.reduce((n, r) => n + r.minutes, 0)).toLocaleString("en-IN")], ["Processing or failed", calls.filter(busy).length + failed.length]].map(([k, v]) => <div key={k} className="card kpi"><b>{v}</b><span className="mute">{k}</span></div>)}</div>
      <div className="two charts"><CallsOverTime time={time} /><ScoreOverTime time={time} /></div>
      <div className="grid charts"><Bars title="Minutes by floor" hint="Minutes of calls analysed." items={floors} /><Bars title="Languages" hint="Detected from each call." items={tally(recent.map((r) => r.language))} /><Bars keep title="People" hint="How many hold each role." items={(Object.keys(ROLES) as Role[]).map((r) => [ROLES[r], people.filter((p) => p.role === r).length])} /></div>
      <div className="card"><div className="row between"><h2>Failed recordings</h2><Link className="btn sm" href="/recordings">All recordings</Link></div>
        {failed.length ? failed.map((c) => <div className="item" key={c.id}><h3>{c.file}</h3><p className="mute">{c.error}</p></div>) : <p className="mute" style={{ marginTop: 6 }}>None.</p>}</div>
    </>
  );
}
