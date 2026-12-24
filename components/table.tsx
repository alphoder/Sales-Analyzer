"use client";
import { Download, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { csv, FILTERS, FLOOR_OPTIONS, inPeriod, iso, matching, PERIODS, type Filters, type Row } from "@/lib/rows";
import { LeadTag, useStore } from "./shell";

/** `val` is what gets sorted and downloaded. `cell` is only for display. */
export type Col<T> = { head: string; val: (r: T) => string | number; cell?: (r: T) => React.ReactNode; num?: boolean; extra?: boolean };

/** Sortable, downloadable table used by every report. */
export function DataTable<T>({ rows, cols, id, sort, file, empty = "Nothing here. Try other filters." }: { rows: T[]; cols: Col<T>[]; id: (r: T) => string; sort?: [number, 1 | -1]; file: string; empty?: string }) {
  const [by, setBy] = useState(sort), [limit, setLimit] = useState(25), [wide, setWide] = useState(false);
  const sorted = by ? [...rows].sort((a, b) => { const x = cols[by[0]].val(a), y = cols[by[0]].val(b); return by[1] * (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y))); }) : rows;
  const download = () => {
    const url = URL.createObjectURL(new Blob([csv([cols.map((c) => c.head), ...sorted.map((r) => cols.map((c) => c.val(r)))])], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: url, download: `${file}-${iso(Date.now())}.csv` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  if (!rows.length) return <p className="mute">{empty}</p>;
  return (
    <>
      <div className="row between small mute" style={{ marginBottom: 6 }}><span>{rows.length} in this list</span><div className="row">{cols.some((c) => c.extra) && <button className="btn sm" aria-expanded={wide} onClick={() => setWide(!wide)}>{wide ? "Show less" : "Show more details"}</button>}<button className="btn sm" onClick={download}><Download size={13} />Download</button></div></div>
      <div className="scroll"><table>
        <thead><tr>{cols.map((c, i) => (wide || !c.extra) && <th key={c.head} className={c.num ? "num" : ""} aria-sort={by?.[0] === i ? (by[1] > 0 ? "ascending" : "descending") : undefined}>
          <button className="sort" onClick={() => setBy([i, by?.[0] === i ? (by[1] === 1 ? -1 : 1) : c.num ? -1 : 1])}>{c.head}<span aria-hidden="true">{by?.[0] === i ? (by[1] > 0 ? " ↑" : " ↓") : ""}</span></button></th>)}</tr></thead>
        <tbody>{sorted.slice(0, limit).map((r) => <tr key={id(r)}>{cols.map((c) => (wide || !c.extra) && <td key={c.head} className={c.num ? "num" : ""}>{c.cell ? c.cell(r) : c.val(r)}</td>)}</tr>)}</tbody>
      </table></div>
      {rows.length > limit && <button className="btn sm" style={{ marginTop: 14 }} onClick={() => setLimit(limit + 50)}>Show more, {rows.length - limit} left</button>}
    </>
  );
}

export const day = (at: number) => new Date(at).toLocaleDateString([], { day: "numeric", month: "short" });
export const Customer = ({ r }: { r: Row }) => (r.id ? <Link href={`/calls/${r.id}`}>{r.customer}</Link> : <>{r.customer} <span className="small mute">Sample</span></>);
export const COL = {
  customer: { head: "Customer", val: (r: Row) => r.customer, cell: (r: Row) => <Customer r={r} /> }, caller: { head: "Caller", val: (r: Row) => r.caller },
  date: { head: "Date", val: (r: Row) => iso(r.at), cell: (r: Row) => <span style={{ whiteSpace: "nowrap" }}>{day(r.at)}</span> }, minutes: { head: "Minutes", val: (r: Row) => Math.round(r.minutes * 10) / 10, num: true },
  lead: { head: "Interest", val: (r: Row) => ["hot", "warm", "cold", "not_interested"].indexOf(r.lead) + 1, cell: (r: Row) => <LeadTag lead={r.lead} /> },
  leadScore: { head: "Lead score", val: (r: Row) => r.leadScore, num: true },
  grade: { head: "Grade", val: (r: Row) => r.grade }, score: { head: "Score", val: (r: Row) => r.score, num: true }, remark: { head: "What happened", val: (r: Row) => r.remark }, stage: { head: "Stage", val: (r: Row) => r.stage },
} satisfies Record<string, Col<Row>>;

/** Everything on a report page comes from here: `base` is date and floor only, `rows` has every filter applied. */
export function useFiltered() {
  const { rows: all, filters } = useStore();
  const base = inPeriod(all, filters, Date.now());
  return { base, rows: matching(base, filters) };
}

export function FilterBar() {
  const { filters, setFilters, me, rows } = useStore(), { base, rows: shown } = useFiltered();
  const [more, setMore] = useState(false);
  const set = (k: string, v: string) => { const next: Filters = { ...filters, [k]: v }; if (!v) delete next[k]; setFilters(next); };
  const on = FILTERS.filter((f) => filters[f.key]), hidden = FILTERS.filter((f) => f.more && filters[f.key]).length + Number(!!filters.floor);
  const Pick = ({ k, label, options, any = "any" }: { k: string; label: string; options: [string, string][]; any?: string }) => (
    <label className={`pickf ${filters[k] ? "on" : ""}`}><span>{label}</span><select value={filters[k] ?? ""} onChange={(e) => set(k, e.target.value)}><option value="">{any}</option>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
  );
  const callers = [...new Set(rows.map((r) => r.caller))].sort().map((n) => [n, n] as [string, string]);
  return (
    <section className="fbar" aria-label="Filters">
      <div className="row">
        <label className="pickf on"><span>Dates</span><select value={filters.period ?? "30"} onChange={(e) => set("period", e.target.value)}>{PERIODS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
        {filters.period === "custom" && <><input className="in date" type="date" aria-label="From" value={filters.from ?? ""} onChange={(e) => set("from", e.target.value)} /><input className="in date" type="date" aria-label="To" value={filters.to ?? ""} onChange={(e) => set("to", e.target.value)} /></>}
        {me.role !== "caller" && <>{Pick({ k: "caller", label: "Caller", options: callers, any: "all" })}{more && Pick({ k: "floor", label: "Floor", options: FLOOR_OPTIONS, any: "all" })}</>}
        {FILTERS.filter((f) => !f.more || more).map((f) => <span key={f.key}>{Pick({ k: f.key, label: f.label, options: f.options })}</span>)}
        <button className="btn sm" aria-expanded={more} onClick={() => setMore(!more)}>{more ? "Fewer filters" : `More filters${hidden ? ` (${hidden} on)` : ""}`}</button>
      </div>
      <div className="row between small mute" style={{ marginTop: 10 }}>
        <div className="row" style={{ gap: 6 }}>{on.map((f) => <button key={f.key} className="tag on" onClick={() => set(f.key, "")} aria-label={`Remove ${f.label} filter`}>{f.label}: {f.options.find(([v]) => v === filters[f.key])?.[1]} <X size={11} /></button>)}
          {(on.length > 0 || filters.floor || filters.caller) && <button className="btn sm" onClick={() => setFilters({ period: filters.period ?? "30", ...(filters.from && { from: filters.from }), ...(filters.to && { to: filters.to }) })}>Clear all</button>}</div>
        <span>{more && <>Dialled <b>{base.reduce((n, r) => n + r.dials, 0).toLocaleString("en-IN")}</b> · Answered <b>{base.length}</b> · </>}Showing <b>{shown.length}</b> calls</span>
      </div>
    </section>
  );
}
