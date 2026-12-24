"use client";
import Link from "next/link";
import { useState } from "react";
import { compare, inPeriod, share, stats, team, type Compared } from "@/lib/rows";
import { FLOORS, ROLES, type Role } from "@/lib/types";
import { AiNext } from "../ai";
import { Bars, tally } from "../charts";
import { busy, Head, useStore } from "../shell";
import { DataTable, type Col } from "../table";

type Line = { name: string; floor?: string; callers: number; s: Compared };
const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

/** The admin compares floors and managers. Coaching callers and chasing leads stay with the managers. */
export function CompanyDashboard() {
  const { people, rows } = useStore(), [days, setDays] = useState("30"), now = Date.now();
  const line = (name: string, who: typeof people, floor?: string): Line => { const names = new Set(who.map((p) => p.name)); return { name, floor, callers: who.length, s: compare(rows.filter((r) => names.has(r.caller)), days, now) }; };
  const callers = people.filter((p) => p.role === "caller"), all = compare(rows, days, now);
  const floors = FLOORS.map((f) => line(f, callers.filter((p) => p.floor === f))).filter((l) => l.callers);
  // Only managers with callers of their own, so the head manager does not repeat everyone's numbers.
  const managers = people.filter((p) => p.role === "manager").map((m) => line(m.name, callers.filter((p) => p.reportsTo === m.id), m.floor)).filter((l) => l.callers);
  const led = new Set(people.filter((p) => p.role === "manager").flatMap((m) => team(m.id, people)).map((p) => p.id)), alone = callers.filter((p) => !led.has(p.id)).length;
  const n = (head: string, val: (l: Line) => number, show = (v: number) => v.toLocaleString("en-IN")): Col<Line> => ({ head, val, num: true, cell: (l) => show(val(l)) }), pct = (v: number) => `${v}%`;
  const cols: Col<Line>[] = [n("Callers", (l) => l.callers), n("Calls", (l) => l.s.calls), n("Minutes", (l) => l.s.minutes), n("Score", (l) => l.s.score), n("Score change", (l) => l.s.scoreChange, signed), n("Won", (l) => l.s.won), n("Win rate", (l) => l.s.win, pct), n("Serious breaches", (l) => l.s.breach, pct)];
  const kpis: [string, string | number, string][] = [
    ["Calls analysed", all.calls.toLocaleString("en-IN"), `${all.minutes.toLocaleString("en-IN")} minutes`], ["Average call score", all.score, `${signed(all.scoreChange)} on the ${days} days before`],
    ["Win rate", pct(all.win), `${signed(all.winChange)} points, ${all.won} policies won`], ["Calls with a serious breach", pct(all.breach), `${signed(all.breachChange)} points on the ${days} days before`]];
  const samples = inPeriod(rows, { period: days }, now).filter((r) => !r.id).length;
  return (
    <>
      <Head title="Company overview" sub={`How floors and managers compare across the company.${samples ? ` Includes ${samples} invented sample calls.` : ""}`}>
        <div className="tabs fit" role="group" aria-label="Period">{["7", "30"].map((d) => <button key={d} aria-pressed={d === days} onClick={() => setDays(d)}>Last {d} days</button>)}</div></Head>
      <AiNext />
      <div className="grid four" style={{ marginBottom: 20 }}>{kpis.map(([k, v, note]) => <div key={k} className="card kpi"><b>{v}</b><span className="mute">{k}</span><p className="small mute">{note}</p></div>)}</div>
      <div className="card" style={{ marginBottom: 20 }}><h2 style={{ marginBottom: 10 }}>Floors</h2><DataTable file="floors" id={(l) => l.name} rows={floors} sort={[4, -1]} cols={[{ head: "Floor", val: (l) => l.name }, ...cols]} empty="No caller has a floor yet." /></div>
      <div className="grid charts"><Bars title="Score by manager" hint="Average call score of each manager's callers." items={managers.map((l) => [l.name, l.s.score])} /><Bars title="Win rate by manager" hint="Policies won out of calls analysed." unit="%" items={managers.map((l) => [l.name, l.s.win])} /><Bars title="Serious breaches by manager" hint="Share of calls with a serious breach." unit="%" items={managers.map((l) => [l.name, l.s.breach])} /></div>
      <div className="card"><div className="row between" style={{ marginBottom: 10 }}><h2>Managers</h2><Link className="btn sm" href="/team">See their callers</Link></div>
        <DataTable file="managers" id={(l) => l.name} rows={managers} sort={[5, -1]} cols={[{ head: "Manager", val: (l) => l.name }, { head: "Floor", val: (l) => l.floor ?? "" }, ...cols]} empty="No manager has callers yet." />
        {alone > 0 && <p style={{ marginTop: 14 }}>{alone} {alone === 1 ? "caller has" : "callers have"} no manager. <Link href="/people">Set who they report to</Link></p>}</div>
    </>
  );
}

export function SystemHealth() {
  const { calls, people, rows } = useStore(), failed = calls.filter((c) => c.status === "error"), recent = inPeriod(rows, { period: "30" }, Date.now()), s = stats(recent);
  const floors = Object.entries(Object.groupBy(recent, (r) => r.floor || "No floor")).map(([n, r]) => [n, Math.round(r!.reduce((x, c) => x + c.minutes, 0))] as [string, number]);
  return (
    <>
      <Head title="System health" sub="Processing, minutes and people over the last 30 days, with sample calls included." />
      <div className="grid four" style={{ marginBottom: 20 }}>{[["Dials", s.dials.toLocaleString("en-IN")], ["Dials answered", `${share(recent.length, s.dials)}%`], ["Minutes analysed", Math.round(recent.reduce((n, r) => n + r.minutes, 0)).toLocaleString("en-IN")], ["Processing or failed", calls.filter(busy).length + failed.length]].map(([k, v]) => <div key={k} className="card kpi"><b>{v}</b><span className="mute">{k}</span></div>)}</div>
      <div className="grid charts"><Bars title="Minutes by floor" hint="Minutes of calls analysed." items={floors} /><Bars title="Languages" hint="Detected from each call." items={tally(recent.map((r) => r.language))} /><Bars keep title="People" hint="How many hold each role." items={(Object.keys(ROLES) as Role[]).map((r) => [ROLES[r], people.filter((p) => p.role === r).length])} /></div>
      <div className="card"><div className="row between"><h2>Failed recordings</h2><Link className="btn sm" href="/recordings">All recordings</Link></div>
        {failed.length ? failed.map((c) => <div className="item" key={c.id}><h3>{c.file}</h3><p className="mute">{c.error}</p></div>) : <p className="mute" style={{ marginTop: 6 }}>None.</p>}</div>
    </>
  );
}
