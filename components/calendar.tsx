"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { iso, type Row } from "@/lib/rows";
import type { FollowUp } from "@/lib/types";
import { LeadTag, useStore } from "./shell";
import { Customer } from "./table";

export type Task = FollowUp & { r: Row; index: number };
export const tasks = (rows: Row[]): Task[] => rows.flatMap((r) => (["Won", "Lost"].includes(r.stage) || r.when === "never" ? [] : r.followups.map((f, index) => ({ ...f, r, index }))));

export function Done({ t }: { t: Task }) {
  const { post, toast } = useStore();
  return <label className="row" style={{ flexWrap: "nowrap" }}><input type="checkbox" checked={!!t.done} disabled={!t.r.id} title={t.r.id ? "Mark as done" : "Sample rows cannot be changed"} onChange={(e) => post(`/api/calls/${t.r.id}/followup`, { index: t.index, done: e.target.checked }).catch((x) => toast(x.message))} />{t.task}</label>;
}

export function Calendar({ rows }: { rows: Row[] }) {
  const today = iso(Date.now()), [day, setDay] = useState(today), [month, setMonth] = useState(today.slice(0, 7));
  const all = tasks(rows).filter((t) => t.due_date), [y, m] = month.split("-").map(Number);
  const first = new Date(y, m - 1, 1), lead = (first.getDay() + 6) % 7, days = new Date(y, m, 0).getDate(); // weeks start on Monday
  const move = (n: number) => setMonth(iso(new Date(y, m - 1 + n, 1).getTime()).slice(0, 7));
  const list = all.filter((t) => t.due_date === day).sort((a, b) => Number(!!a.done) - Number(!!b.done) || b.r.leadScore - a.r.leadScore);
  return (
    <div className="two cal">
      <div className="card"><div className="row between" style={{ marginBottom: 12 }}><h2>{first.toLocaleDateString([], { month: "long", year: "numeric" })}</h2><div className="row" style={{ gap: 6 }}><button className="btn sm" onClick={() => { setMonth(today.slice(0, 7)); setDay(today); }}>Today</button><button className="btn sm" aria-label="Previous month" onClick={() => move(-1)}><ChevronLeft size={14} /></button><button className="btn sm" aria-label="Next month" onClick={() => move(1)}><ChevronRight size={14} /></button></div></div>
        <div className="month">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <span key={d} className="small mute">{d}</span>)}
          {Array.from({ length: lead }, (_, i) => <span key={`b${i}`} />)}
          {Array.from({ length: days }, (_, i) => { const d = `${month}-${String(i + 1).padStart(2, "0")}`, due = all.filter((t) => t.due_date === d), open = due.filter((t) => !t.done), hot = open.filter((t) => t.r.lead === "hot").length;
            return <button key={d} aria-pressed={d === day} aria-label={`${d}: ${open.length} open, ${hot} hot`} className={`${d === today ? "today" : ""} ${open.length && d < today ? "late" : ""}`} onClick={() => setDay(d)}><b>{i + 1}</b>{open.length > 0 && <em>{open.length} open</em>}{hot > 0 && <i>{hot} hot</i>}</button>; })}</div>
        <p className="small mute" style={{ marginTop: 12 }}>Red days have work that is overdue.</p></div>
      <div className="card"><h2>{new Date(`${day}T12:00:00`).toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" })}</h2>
        {list.length ? list.map((t) => <div className="item" key={`${t.r.key}-${t.index}`}><Done t={t} /><div className="row small"><Customer r={t.r} /><LeadTag lead={t.r.lead} /><span className="mute">{t.owner === "caller" ? t.r.caller : "Customer to do"}</span></div></div>) : <p className="mute" style={{ marginTop: 8 }}>Nothing is due on this day.</p>}</div>
    </div>
  );
}
