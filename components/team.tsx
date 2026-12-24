"use client";
import { ChevronRight, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { atRisk, stats, team, type Stats } from "@/lib/rows";
import type { Person } from "@/lib/types";
import { Head, useStore } from "./shell";
import { DataTable, FilterBar, useFiltered, type Col } from "./table";

type Line = { p: Person; s: Stats; size: number; risk: boolean };
const VIEWS = ["Everyone", "Not calling", "Needs help"] as const;

export function Team({ help }: { help?: boolean }) {
  const { people, me } = useStore(), { base, rows } = useFiltered();
  const [mode, setMode] = useState<"tree" | "flat">(help ? "flat" : "tree"), [at, setAt] = useState(me.id), [view, setView] = useState<(typeof VIEWS)[number]>(help ? "Needs help" : "Everyone"), [q, setQ] = useState("");
  const line = (p: Person): Line => {
    const under = p.role === "manager" ? team(p.id, people) : [p], names = new Set(under.filter((x) => x.role === "caller").map((x) => x.name));
    const s = stats(rows.filter((r) => names.has(r.caller)), base.filter((r) => names.has(r.caller)));
    return { p, s, size: names.size, risk: p.role === "caller" && atRisk(s) };
  };
  // An admin sits outside the tree, so their level starts with everyone who reports to nobody.
  const root = me.role === "admin" ? "" : me.id, below = (id: string) => people.filter((p) => p.role !== "admin" && p.reportsTo === (id === me.id ? root : id));
  const all = team(root, people).filter((p) => p.role !== "admin"), callers = all.filter((p) => p.role === "caller").map(line), find = q.trim().toLowerCase();
  const views = { Everyone: callers, "Not calling": callers.filter((l) => !l.s.dials), "Needs help": callers.filter((l) => l.risk) };
  const flat = mode === "flat" || !!find; // searching looks through every level
  const shown = flat ? (find ? all.map(line).filter((l) => l.p.name.toLowerCase().includes(find)) : views[view]) : below(at).map(line);
  const path: Person[] = [], top = me.role === "admin" ? "Everyone" : "My team";
  for (let p = people.find((x) => x.id === at); p; p = p.id === me.id ? undefined : people.find((x) => x.id === p!.reportsTo)) path.unshift(p);
  if (path[0]?.id !== me.id) path.unshift(me);
  const n = (head: string, val: (l: Line) => number, unit = "", extra = false): Col<Line> => ({ head, val, extra, num: true, cell: (l) => `${val(l).toLocaleString("en-IN")}${unit}` });
  const cols: Col<Line>[] = [
    { head: "Name", val: (l) => l.p.name, cell: (l) => <span className="row" style={{ gap: 6 }}>{l.p.role === "manager" ? <button className="link" onClick={() => { setAt(l.p.id); setMode("tree"); setQ(""); }}>{l.p.name}<ChevronRight size={14} /></button> : <Link href={`/leads?caller=${encodeURIComponent(l.p.name)}`}>{l.p.name}</Link>}{l.risk && <span className="tag hot"><TriangleAlert size={11} /> Needs help</span>}</span> },
    { head: "Floor", val: (l) => l.p.floor, extra: true }, ...(flat ? [] : [n("Callers", (l) => l.size)]),
    n("Dialled", (l) => l.s.dials, "", true), n("Answered", (l) => l.s.connect, "%", true), n("Calls", (l) => l.s.calls), n("Score", (l) => l.s.score), n("Hot", (l) => l.s.hot), n("Won", (l) => l.s.won),
    ...(flat ? [n("Serious mistakes", (l) => l.s.serious, "", true), n("Worries answered well", (l) => l.s.handled, "%", true), n("Silent time", (l) => l.s.dead, "%", true)] : []),
  ];
  return (
    <>
      <Head title="Team" sub="Press a name to see more." />
      <FilterBar />
      <div className="card">
        <div className="row between" style={{ marginBottom: 16 }}>
          <div className="row"><div className="tabs fit" role="group" aria-label="Layout">{(["tree", "flat"] as const).map((m) => <button key={m} aria-pressed={!flat === (m === "tree")} onClick={() => { setMode(m); setQ(""); }}>{m === "tree" ? "By team" : "All callers"}</button>)}</div>
            {flat && !find && <div className="tabs fit" role="group" aria-label="Show">{VIEWS.map((v) => <button key={v} aria-pressed={v === view} onClick={() => setView(v)}>{v} {views[v].length}</button>)}</div>}</div>
          <input className="in" type="search" style={{ width: 220 }} aria-label="Find a person" placeholder="Find a person" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {!flat && <nav className="row" aria-label="Level" style={{ marginBottom: 12, gap: 4 }}>{path.map((p, i) => <span key={p.id} className="row" style={{ gap: 4 }}>{i > 0 && <ChevronRight size={13} />}{i < path.length - 1 ? <button className="link" onClick={() => setAt(p.id)}>{i ? p.name : top}</button> : <b>{i ? p.name : top}</b>}</span>)}</nav>}
        <DataTable key={`${flat}${view}${at}`} file="people" id={(l) => l.p.id} rows={shown} cols={cols} sort={[cols.findIndex((c) => c.head === "Score"), -1]} empty={flat ? "Nobody here." : "Nobody reports to this person yet."} />
        <p className="small mute" style={{ marginTop: 14 }}>Dialled and answered use dates, caller and floor only. Needs help means 3 or more calls with an average under 55, or a serious mistake in a third of them.</p>
      </div>
    </>
  );
}
