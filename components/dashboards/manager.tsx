"use client";
import Link from "next/link";
import { stats, timeline } from "@/lib/rows";
import { AiNext } from "../ai";
import { Bars, CallsOverTime, Grades, LeadMix, ScoreOverTime, tally } from "../charts";
import { Head, nameOf, useStore } from "../shell";
import { FilterBar, useFiltered } from "../table";

export function ManagerDashboard() {
  const { rubric, calls, filters } = useStore(), { rows, base } = useFiltered(), s = stats(rows, base), time = timeline(rows, filters, Date.now());
  const callers = Object.entries(Object.groupBy(rows, (r) => r.caller)).map(([n, r]) => [n, stats(r!).score] as [string, number]);
  const names = Object.fromEntries(rubric.map((r) => [r.id, r.name])), samples = rows.filter((r) => !r.id).length;
  const serious = calls.filter((c) => c.status === "done" && c.analysis).flatMap((c) => c.analysis!.mistakes.filter((m) => m.severity === "critical").map((m) => ({ c, m })));
  return (
    <>
      <Head title="Team overview" sub={`How the team is doing, and where to coach.${samples ? ` Includes ${samples} invented sample calls.` : ""}`} />
      <AiNext />
      <FilterBar />
      <div className="grid four" style={{ marginBottom: 20 }}>{[["Calls analysed", s.calls], ["Average call score", s.score], ["Hot leads", s.hot], ["Policies won", s.won]].map(([k, v]) => <div key={k} className="card kpi"><b>{v}</b><span className="mute">{k}</span></div>)}</div>
      {!rows.length ? <p className="card mute">Nothing matches these filters.</p> : <>
        <div className="two charts"><CallsOverTime time={time} /><ScoreOverTime time={time} /></div>
        <div className="grid charts"><LeadMix rows={rows} /><Grades rows={rows} /><Bars title="Callers" hint="Average call score, best first." items={callers} /></div>
        <div className="grid charts"><Bars title="What customers are like" hint="Tags the AI marked while reading each call." items={tally(rows.flatMap((r) => r.tags))} /><Bars title="What happened on calls" hint="Tags on what the caller did." items={tally(rows.flatMap((r) => r.callTags))} /><Bars title="Rules broken most" hint="Number of calls that broke each rule." items={tally(rows.flatMap((r) => r.weak.map((w) => names[w] ?? w)))} /></div></>}
      <div className="card"><h2>Serious breaches in uploaded calls</h2>{serious.length ? serious.map(({ c, m }, i) => <div className="item" key={c.id + i}><div className="row between"><h3>{c.caller} with {nameOf(c)}</h3><Link className="btn sm" href={`/calls/${c.id}`}>Open call</Link></div><p>{m.problem}</p></div>) : <p className="mute">None.</p>}</div>
    </>
  );
}
