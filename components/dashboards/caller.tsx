"use client";
import Link from "next/link";
import { Fold, Jobs, NextCall } from "../home";
import { Head, useStore } from "../shell";
import { stats, timeline } from "@/lib/rows";
import { AiNext } from "../ai";
import { Bars, CallsOverTime, ScoreOverTime, tally } from "../charts";

export function CallerDashboard() {
  const { me, rows, calls, rubric } = useStore();
  const done = calls.filter((c) => c.status === "done" && c.analysis && c.lead);
  const time = timeline(rows, { period: "30" }, Date.now());
  const skills = rubric.flatMap((r) => {
    const got = done.flatMap((c) => c.analysis!.criteria.filter((x) => x.id === r.id));
    return got.length ? [{ name: r.name, pct: Math.round((100 * got.reduce((s, x) => s + x.score, 0)) / got.reduce((s, x) => s + x.max, 0)) }] : [];
  }).sort((a, b) => a.pct - b.pct);
  const practise = done.flatMap((c) => c.analysis!.mistakes.map((m) => ({ c, m }))).sort((a, b) => Number(b.m.severity === "critical") - Number(a.m.severity === "critical")).slice(0, 3);
  return (
    <>
      <Head title={`Hello, ${me.name}`} sub="Here is what to do today."><Link className="btn primary" href="/new">Add a call</Link></Head>
      <NextCall rows={rows} />
      <Jobs />
      <AiNext />
      <Fold title="See my graphs and skills">
      <div className="grid four" style={{ marginBottom: 20 }}>{[["My calls", rows.length], ["My average score", stats(rows).score], ["Hot leads", rows.filter((r) => r.lead === "hot").length], ["Policies won", stats(rows).won]].map(([k, v]) => <div key={k} className="card kpi"><b>{v}</b><span className="mute">{k}</span></div>)}</div>
      <div className="two charts"><ScoreOverTime time={time} title="My call score" /><CallsOverTime time={time} /></div>
      <div className="two charts"><Bars title="My customers" hint="Tags the AI marked on the people I spoke to." items={tally(rows.flatMap((r) => r.tags))} /><Bars title="My calls" hint="Tags on what I did well and badly." items={tally(rows.flatMap((r) => r.callTags))} /></div>
      <div className="two">
        <div className="card"><h2>Practise these</h2>
          {practise.length ? practise.map(({ c, m }, i) => <div className="item" key={i}><h3>{m.criterion}</h3><div className="said"><b>You said</b>{c.turns[m.line].text}</div><div className="better"><b>Try this</b>{m.better}</div></div>) : <p className="mute" style={{ marginTop: 6 }}>Nothing yet. Tips appear after your first analysed call.</p>}
        </div>
        <div className="card stack"><h2>My skills, weakest first</h2>
          {skills.length ? skills.map((s) => <div key={s.name}><div className="row between"><span>{s.name}</span><span className="mute">{s.pct}%</span></div><div className="bar"><i style={{ width: `${s.pct}%` }} /></div></div>) : <p className="mute">Nothing yet. Skills appear after your first analysed call.</p>}
        </div>
      </div>
      </Fold>
      {rows.some((r) => !r.id) && <p className="small mute" style={{ marginTop: 16 }}>{rows.filter((r) => !r.id).length} of these calls are made up for this demo.</p>}
    </>
  );
}
