"use client";
import Link from "next/link";
import { Head, nameOf, useStore, type Row } from "@/components/shell";

const avg = (r: Row[]) => (r.length ? Math.round(r.reduce((s, x) => s + x.score, 0) / r.length) : 0);
const won = (r: Row[]) => r.filter((x) => x.stage === "Won").length;

export default function Dashboard() {
  const { rows, rubric, calls } = useStore();
  const callers = Object.entries(Object.groupBy(rows, (r) => r.caller)).map(([n, r]) => [n, r ?? []] as const).sort((a, b) => avg(b[1]) - avg(a[1]));
  const weak = rubric.map((r) => [r.name, rows.filter((x) => x.weak.includes(r.id)).length] as const).filter((w) => w[1]).sort((a, b) => b[1] - a[1]);
  const serious = calls.filter((c) => c.status === "done" && c.analysis).flatMap((c) => c.analysis!.mistakes.filter((m) => m.severity === "critical").map((m) => ({ c, m })));
  return (
    <>
      <Head title="Dashboard" sub="Includes 8 invented sample leads. Calls you upload are added to them." />
      <div className="grid four" style={{ marginBottom: 20 }}>{[["Calls scored", rows.length], ["Average score", avg(rows)], ["Hot leads", rows.filter((r) => r.lead === "hot").length], ["Policies won", won(rows)]].map(([k, v]) => <div key={k} className="card kpi"><b>{v}</b><span className="mute">{k}</span></div>)}</div>
      <div className="two" style={{ marginBottom: 20 }}>
        <div className="card"><h2>Callers</h2><div className="scroll"><table><thead><tr><th>Caller</th><th className="num">Calls</th><th className="num">Won</th><th className="num">Average score</th></tr></thead>
          <tbody>{callers.map(([n, r]) => <tr key={n}><td>{n}</td><td className="num">{r.length}</td><td className="num">{won(r)}</td><td className="num"><b>{avg(r)}</b></td></tr>)}</tbody></table></div></div>
        <div className="card stack"><h2>Rules broken most often</h2>{weak.map(([n, k]) => <div key={n}><div className="row between"><span>{n}</span><span className="mute">{k} of {rows.length} calls</span></div><div className="bar"><i style={{ width: `${(100 * k) / rows.length}%` }} /></div></div>)}</div>
      </div>
      <div className="card"><h2>Serious breaches in uploaded calls</h2>{serious.length ? serious.map(({ c, m }, i) => <div className="item" key={c.id + i}><div className="row between"><h3>{c.caller} with {nameOf(c)}</h3><Link className="btn sm" href={`/calls/${c.id}`}>Open call</Link></div><p>{m.problem}</p></div>) : <p className="mute">None.</p>}</div>
    </>
  );
}
