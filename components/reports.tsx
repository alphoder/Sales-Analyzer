"use client";
import { useState } from "react";
import { clock, iso, share, stats, type Row } from "@/lib/rows";
import { OBJECTIONS, PROFESSIONS, REMARKS, WHEN, type When } from "@/lib/types";
import { Done, tasks, type Task } from "./calendar";
import { Bars, tally } from "./charts";
import { Head, LeadTag } from "./shell";
import { COL, Customer, DataTable, day, FilterBar, useFiltered, type Col } from "./table";

const Kpis = ({ items }: { items: [string, string | number][] }) => <div className="grid four" style={{ marginBottom: 20 }}>{items.map(([k, v]) => <div key={k} className="card kpi"><b>{v}</b><span className="mute">{k}</span></div>)}</div>;
const Tabs = <T extends string>({ items, value, set }: { items: [T, string, number][]; value: T; set: (v: T) => void }) => <div className="tabs fit" role="group" aria-label="Show" style={{ marginBottom: 16 }}>{items.map(([k, t, n]) => <button key={k} aria-pressed={k === value} onClick={() => set(k)}>{t} {n}</button>)}</div>;
type Group = { name: string; rows: Row[] };
type Objected = { name: string; n: number; well: number; poor: number; won: number };
const group = <T,>(rows: T[], by: (r: T) => string) => Object.entries(Object.groupBy(rows, by)).map(([name, r]) => ({ name, rows: r ?? [] }));
const pct = <T,>(head: string, val: (r: T) => number): Col<T> => ({ head, val, num: true, cell: (r) => `${val(r)}%` });

export function Reapproach() {
  const { rows } = useFiltered(), [tab, setTab] = useState<When>("now");
  const open = rows.filter((r) => r.stage !== "Won");
  return (
    <>
      <Head title="Re-approach" sub="Who to contact again, when, and the exact words to open with." />
      <FilterBar />
      <div className="card"><Tabs value={tab} set={setTab} items={(Object.keys(WHEN) as When[]).map((w) => [w, WHEN[w], open.filter((r) => r.when === w).length])} />
        {tab === "never" && <p className="alert">These customers declined or asked us to stop. Do not call or message them.</p>}
        <DataTable key={tab} file="re-approach" id={(r) => r.key} sort={[2, 1]} rows={open.filter((r) => r.when === tab)} cols={[COL.customer, COL.caller, COL.lead, { head: "Why", val: (r) => r.whenWhy }, ...(tab === "never" ? [] : [{ head: "Open with", val: (r: Row) => r.opening }]), COL.date]} />
      </div>
    </>
  );
}

export function FollowUps() {
  const { rows } = useFiltered(), [tab, setTab] = useState("overdue"), today = iso(Date.now());
  const all = tasks(rows);
  const state = (t: Task) => (t.done ? "done" : !t.due_date ? "none" : t.due_date < today ? "overdue" : t.due_date === today ? "today" : "next");
  const names: [string, string][] = [["overdue", "Overdue"], ["today", "Due today"], ["next", "Coming up"], ["none", "No date"], ["done", "Done"]];
  return (
    <>
      <Head title="Follow-ups" sub="Every promise made on a call, by either side, with the date it is due." />
      <FilterBar />
      <div className="card"><Tabs value={tab} set={setTab} items={names.map(([k, t]) => [k, t, all.filter((x) => state(x) === k).length])} />
        <DataTable key={tab} file="follow-ups" id={(t) => `${t.r.key}-${t.index}`} sort={[1, 1]} rows={all.filter((t) => state(t) === tab)} cols={[
          { head: "Task", val: (t) => t.task, cell: (t) => <Done t={t} /> },
          { head: "Due", val: (t) => t.due_date, cell: (t) => (t.due_date ? day(Date.parse(`${t.due_date}T12:00:00`)) : "No date") },
          { head: "Who", val: (t) => (t.owner === "caller" ? t.r.caller : "Customer") }, { head: "Customer", val: (t) => t.r.customer, cell: (t) => <Customer r={t.r} /> }, { head: "Temperature", val: (t) => t.r.lead, cell: (t) => <LeadTag lead={t.r.lead} /> }, { head: "Caller", val: (t) => t.r.caller },
        ]} />
      </div>
    </>
  );
}

export function DeadAir() {
  const { rows } = useFiltered();
  const long = (r: Row) => r.dead > 15, avg = (r: Row[], f: (x: Row) => number) => (r.length ? Math.round(r.reduce((n, x) => n + f(x), 0) / r.length) : 0);
  return (
    <>
      <Head title="Dead air" sub="Silences of 3 seconds or more, measured from the recording itself." />
      <FilterBar />
      <Kpis items={[["Average dead air", `${avg(rows, (r) => r.dead)}%`], ["Calls over 15%", rows.filter(long).length], ["Average caller talk time", `${avg(rows, (r) => r.talk)}%`], ["Calls where the caller talked over 65%", rows.filter((r) => r.talk > 65).length]]} />
      <div className="card" style={{ marginBottom: 20 }}><h2>By caller</h2><DataTable file="dead-air-callers" id={(g) => g.name} sort={[2, -1]} rows={group(rows, (r) => r.caller)} cols={[{ head: "Caller", val: (g) => g.name }, { head: "Calls", val: (g) => g.rows.length, num: true }, pct<Group>("Dead air", (g) => avg(g.rows, (r) => r.dead)), { head: "Calls over 15%", val: (g) => g.rows.filter(long).length, num: true }, pct<Group>("Caller talk time", (g) => avg(g.rows, (r) => r.talk))]} /></div>
      <div className="card"><h2>By call</h2><DataTable file="dead-air-calls" id={(r) => r.key} sort={[4, -1]} rows={rows} cols={[COL.customer, COL.caller, COL.date, COL.minutes, pct<Row>("Dead air", (r) => r.dead), { head: "Silent at", val: (r) => (r.silences ? r.silences.map((s) => `${clock(s.start)} (${Math.round(s.seconds)}s)`).join(", ") || "None" : "Not measured") }, pct<Row>("Caller talk time", (r) => r.talk)]} /></div>
    </>
  );
}

export function Transfers() {
  const { rows } = useFiltered(), moved = rows.filter((r) => r.transfer);
  const cols = (head: string): Col<Group>[] => [{ head, val: (g) => g.name }, { head: "Transfers", val: (g) => g.rows.length, num: true }, { head: "Hot", val: (g) => stats(g.rows).hot, num: true }, { head: "Won", val: (g) => stats(g.rows).won, num: true }, pct("Won rate", (g) => share(stats(g.rows).won, g.rows.length))];
  return (
    <>
      <Head title="Call transfers" sub="Calls handed to another person, and what came of them." />
      <FilterBar />
      <Kpis items={[["Transferred", moved.length], ["Share of calls", `${share(moved.length, rows.length)}%`], ["Won after transfer", `${share(stats(moved).won, moved.length)}%`], ["Won without transfer", `${share(stats(rows).won - stats(moved).won, rows.length - moved.length)}%`]]} />
      <div className="two" style={{ marginBottom: 20 }}><div className="card"><h2>Sent to</h2><DataTable file="transfers-to" id={(g) => g.name} sort={[1, -1]} rows={group(moved, (r) => r.transfer)} cols={cols("Sent to")} /></div>
        <div className="card"><h2>Sent by</h2><DataTable file="transfers-by" id={(g) => g.name} sort={[1, -1]} rows={group(moved, (r) => r.caller)} cols={cols("Caller")} /></div></div>
      <div className="card"><h2>Transferred calls</h2><DataTable file="transfers" id={(r) => r.key} sort={[3, -1]} rows={moved} cols={[COL.customer, COL.caller, { head: "Sent to", val: (r) => r.transfer }, COL.date, COL.lead, COL.score, COL.stage]} /></div>
    </>
  );
}

export function Insights() {
  const { rows } = useFiltered(), all = rows.flatMap((r) => r.objections.map((o) => ({ r, o })));
  const objections = OBJECTIONS.map((name) => { const x = all.filter(({ o }) => o.type === name); return { name, n: x.length, well: share(x.filter(({ o }) => o.handled === "well").length, x.length), poor: x.filter(({ o }) => o.handled === "poorly").length, won: share(x.filter(({ r }) => r.stage === "Won").length, x.length) }; }).filter((x) => x.n);
  const split = (names: string[], by: (r: Row) => string) => names.map((name) => ({ name, rows: rows.filter((r) => by(r) === name) })).filter((g) => g.rows.length);
  const cols = (head: string): Col<Group>[] => [{ head, val: (g) => g.name }, { head: "Calls", val: (g) => g.rows.length, num: true }, pct("Hot", (g) => share(stats(g.rows).hot, g.rows.length)), pct("Won", (g) => share(stats(g.rows).won, g.rows.length)), { head: "Score", val: (g) => stats(g.rows).score, num: true }];
  const s = stats(rows);
  return (
    <>
      <Head title="Customer insights" sub="What customers worry about, who buys, and how well the team answers." />
      <FilterBar />
      <Kpis items={[["Objections raised", all.length], ["Handled well", `${s.handled}%`], ["Named a competitor", rows.filter((r) => r.competitor).length], ["Ended in a bad mood", rows.filter((r) => r.mood === "negative").length]]} />
      <div className="two charts"><Bars title="What customers are like" hint="Tags the AI marked while reading each call." limit={12} items={tally(rows.flatMap((r) => r.tags))} /><Bars title="What they worry about" hint="Number of calls with each objection." limit={12} items={objections.map((o) => [o.name, o.n])} /></div>
      <div className="card" style={{ marginBottom: 20 }}><h2>Objections</h2><DataTable file="objections" id={(x) => x.name} sort={[1, -1]} rows={objections} cols={[{ head: "Objection", val: (x) => x.name }, { head: "Calls", val: (x) => x.n, num: true }, pct<Objected>("Handled well", (x) => x.well), { head: "Handled poorly", val: (x) => x.poor, num: true }, pct<Objected>("Won", (x) => x.won)]} /></div>
      <div className="two"><div className="card"><h2>How calls ended</h2><DataTable file="remarks" id={(g) => g.name} sort={[1, -1]} rows={split(REMARKS, (r) => r.remark)} cols={cols("Remark")} /></div>
        <div className="card"><h2>By profession</h2><DataTable file="professions" id={(g) => g.name} sort={[3, -1]} rows={split(PROFESSIONS, (r) => r.profession)} cols={cols("Profession")} /></div></div>
    </>
  );
}
