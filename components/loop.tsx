"use client";
import { ClipboardCopy, Dumbbell, Headphones, Microscope, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { nameOf, share, stats } from "@/lib/rows";
import { WHEN } from "@/lib/types";
import { Practice } from "./practice";
import { Head, useStore } from "./shell";

/** Train before the call, help during it, analyse after it. What goes wrong in one call becomes the next practice. */
export function Loop() {
  const { rows: all, calls, rubric, me, toast } = useStore();
  const names = [...new Set(all.map((r) => r.caller))].sort(), latest = calls.find((c) => c.status === "done" && c.analysis)?.caller;
  const [picked, setPicked] = useState(me.role === "caller" ? me.name : latest ?? names[0]);
  const rows = all.filter((r) => r.caller === picked).sort((a, b) => a.at - b.at);
  if (!rows.length) return <Head title="Coaching loop" sub="The loop starts after the first analysed call." />;

  const real = calls.filter((c) => c.caller === picked && c.status === "done" && c.analysis).sort((a, b) => b.calledAt - a.calledAt), last = real[0];
  // The newest uploaded call decides what to practise. Without one, use the rule this caller breaks most.
  const lowest = last && [...last.analysis!.criteria].sort((a, b) => a.score / a.max - b.score / b.max)[0];
  const rule = rubric.find((r) => r.id === lowest?.id) ?? rubric.map((r) => ({ r, n: rows.filter((x) => x.weak.includes(r.id)).length })).sort((a, b) => b.n - a.n)[0].r;
  const drill = last?.analysis!.drill, practise = drill?.text ? `${drill.title}: ${drill.text}` : `${rule.name}: ${rule.description}`;
  const order = Object.keys(WHEN), next = rows.filter((r) => !["Won", "Lost"].includes(r.stage) && r.when !== "never").sort((a, b) => Number(!!b.id) - Number(!!a.id) || order.indexOf(a.when) - order.indexOf(b.when))[0];
  const deep = calls.find((c) => c.id === next?.id)?.analysis;
  const half = Math.floor(rows.length / 2), older = rows.slice(0, half), newer = rows.slice(half);
  const broke = (r: typeof rows) => share(r.filter((x) => x.weak.includes(rule.id)).length, r.length);
  const help = next && [["Open with", next.opening], ["Their worry", deep?.person.worries || next.objections.map((o) => o.type).join(", ")], ["Ask", deep?.missing.join(" ")], ["Avoid", deep?.avoid]].filter(([, x]) => x);
  const copy = (text: string) => navigator.clipboard.writeText(text).then(() => toast("Copied."), () => toast("Could not copy."));
  const Card = ({ icon: Icon, when, title, children }: { icon: typeof Dumbbell; when: string; title: string; children: React.ReactNode }) => <div className="card stack" style={{ alignContent: "start" }}><div className="row"><span className="tile" style={{ width: 40, height: 40, borderRadius: 12 }}><Icon size={19} /></span><div><span className="small mute">{when}</span><h2>{title}</h2></div></div>{children}</div>;
  return (
    <>
      <Head title="Coaching loop" sub="Train before the call, get help during it, learn from it after. Then train on what went wrong.">
        {me.role !== "caller" && <select className="in" aria-label="Caller" style={{ width: "auto", borderRadius: 99 }} value={picked} onChange={(e) => setPicked(e.target.value)}>{names.map((n) => <option key={n}>{n}</option>)}</select>}</Head>
      <div className="grid" style={{ marginBottom: 20 }}>
        <Card icon={Dumbbell} when="1. Before the call" title="Pre-call trainer"><p><b>Practise: {rule.name}</b></p><p>{practise}</p><Practice rule={rule.id} /></Card>
        <Card icon={Headphones} when="2. During the call" title="Live call helper">{next && help ? <><p><b>Next: {next.customer}</b>{!next.id && <span className="small mute"> Sample</span>}</p>{help.map(([k, x]) => <div key={k}><span className="small mute">{k}</span><p>{x}</p></div>)}<div><button className="btn sm" onClick={() => copy([`Call with ${next.customer}`, ...help.map(([k, x]) => `${k}: ${x}`)].join("\n"))}><ClipboardCopy size={13} />Copy for the live helper</button></div></> : <p className="mute">Nobody is waiting for a call.</p>}</Card>
        <Card icon={Microscope} when="3. After the call" title="Post-call analysis">{last ? <><p><b>Last call: {nameOf(last)}, {last.analysis!.score} of 100</b></p><p>{last.analysis!.next_time[0]?.action ?? last.analysis!.mistakes[0]?.problem ?? "No mistakes found."}</p><div><Link className="btn sm" href={`/calls/${last.id}`}>Open the report</Link></div></> : <><p><b>{rows.length} sample calls, average {stats(rows).score}</b></p><p className="mute">Upload a real call to get a full report.</p></>}</Card>
      </div>
      <div className="card"><div className="row"><TrendingUp size={18} /><h2>Is it working?</h2></div>
        <div className="scroll"><table style={{ marginTop: 8 }}><thead><tr><th>{picked}</th><th className="num">Earlier {older.length} calls</th><th className="num">Latest {newer.length} calls</th></tr></thead><tbody>
          <tr><td>Average score</td><td className="num">{older.length ? stats(older).score : "–"}</td><td className="num"><b>{stats(newer).score}</b></td></tr>
          <tr><td>Calls that broke “{rule.name}”</td><td className="num">{older.length ? `${broke(older)}%` : "–"}</td><td className="num"><b>{broke(newer)}%</b></td></tr></tbody></table></div>
        <p className="small mute" style={{ marginTop: 12 }}>{rows.some((r) => !r.id) && "These figures include invented sample calls. "}The live call helper is not connected yet, so copy its brief across.</p></div>
    </>
  );
}
