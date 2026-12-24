"use client";
import { useState } from "react";
import { GRADES, share, stats, type Row, type timeline } from "@/lib/rows";
import { LEADS, PASS_MARK, type LeadKind } from "@/lib/types";

type Time = ReturnType<typeof timeline>;
const KINDS = Object.keys(LEADS) as LeadKind[];
const nice = (n: number) => { const p = 10 ** Math.floor(Math.log10(Math.max(n, 1))); return ([1, 2, 4, 5, 10].find((m) => m * p >= n) ?? 10) * p; };

/** Title, a line that names whatever is under the pointer, the chart, and the same numbers as a table. */
function Figure({ title, hint, legend, head, rows, children }: { title: string; hint: string; legend?: boolean; head: string[]; rows: (string | number)[][]; children: React.ReactNode }) {
  return (
    <figure className="card fig"><figcaption><h2>{title}</h2><p className="small mute" aria-live="off">{hint}</p></figcaption>
      {legend && <div className="legend small">{KINDS.map((k) => <span key={k}><i className={`k-${k}`} />{LEADS[k]}</span>)}</div>}
      {children}
      <details className="small"><summary>Show as a table</summary><div className="scroll"><table><thead><tr>{head.map((h, i) => <th key={h} className={i ? "num" : ""}>{h}</th>)}</tr></thead><tbody>{rows.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i} className={i ? "num" : ""}>{c}</td>)}</tr>)}</tbody></table></div></details>
    </figure>
  );
}
const Axis = ({ time }: { time: Time }) => <div className="xaxis small mute"><span>{time[0]?.label}</span><span>{time[Math.floor(time.length / 2)]?.label}</span><span>{time.at(-1)?.label}</span></div>;

export function CallsOverTime({ time }: { time: Time }) {
  const [at, setAt] = useState<number | null>(null), top = nice(Math.max(1, ...time.map((t) => t.rows.length)));
  const n = (t: Time[number], k: LeadKind) => t.rows.filter((r) => r.lead === k).length, on = at == null ? null : time[at];
  return (
    <Figure title="Calls by lead temperature" legend hint={on ? `${on.label}: ${on.rows.length} calls, ${KINDS.map((k) => `${n(on, k)} ${LEADS[k].toLowerCase()}`).join(", ")}` : `${time.reduce((s, t) => s + t.rows.length, 0)} calls. Point at a column for details.`}
      head={["Date", ...KINDS.map((k) => LEADS[k])]} rows={time.map((t) => [t.label, ...KINDS.map((k) => n(t, k))])}>
      <div className="plot"><span className="tick" style={{ bottom: "100%" }}>{top}</span><span className="tick" style={{ bottom: "50%" }}>{top / 2}</span>
        <div className="colset" onMouseLeave={() => setAt(null)}>{time.map((t, i) => <div key={t.at} className={at === i ? "on" : ""} onMouseEnter={() => setAt(i)}><span style={{ height: `${(100 * t.rows.length) / top}%` }}>{[...KINDS].reverse().map((k) => n(t, k) > 0 && <i key={k} className={`k-${k}`} style={{ flex: n(t, k) }} />)}</span></div>)}</div></div>
      <Axis time={time} />
    </Figure>
  );
}

export function ScoreOverTime({ time: all, title = "Average call score" }: { time: Time; title?: string }) {
  const time = all.filter((t) => t.rows.length), [at, setAt] = useState<number | null>(null), y = time.map((t) => stats(t.rows).score);
  const x = (i: number) => (time.length > 1 ? (100 * i) / (time.length - 1) : 50), i = at ?? time.length - 1;
  if (!time.length) return null;
  return (
    <Figure title={title} hint={`${time[i].label}: ${y[i]} of 100, from ${time[i].rows.length} ${time[i].rows.length === 1 ? "call" : "calls"}`} head={["Date", "Average score", "Calls"]} rows={time.map((t, n) => [t.label, y[n], t.rows.length])}>
      <div className="plot"><span className="tick" style={{ bottom: "100%" }}>100</span><span className="tick" style={{ bottom: "50%" }}>50</span><div className="ref" style={{ bottom: `${PASS_MARK}%` }}><span>Pass mark {PASS_MARK}</span></div>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points={y.map((v, n) => `${x(n)},${100 - v}`).join(" ")} fill="none" stroke="hsl(var(--blue))" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" /></svg>
        <b className="dot" style={{ left: `${x(i)}%`, bottom: `${y[i]}%` }} />
        <div className="hits" onMouseLeave={() => setAt(null)} onMouseMove={(e) => { const b = e.currentTarget.getBoundingClientRect(); setAt(Math.round(((e.clientX - b.left) / b.width) * (time.length - 1))); }} /></div>
      <Axis time={time} />
    </Figure>
  );
}

/** One measure across named things, longest first unless `keep` is set. */
export function Bars({ title, hint, items, unit = "", keep, limit = 7 }: { title: string; hint: string; items: [name: string, value: number][]; unit?: string; keep?: boolean; limit?: number }) {
  const rows = (keep ? items : [...items].sort((a, b) => b[1] - a[1])).slice(0, limit), top = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <div className="card fig"><h2>{title}</h2><p className="small mute">{hint}</p>
      {rows.length ? <div className="hbars">{rows.map(([n, v]) => <div key={n} title={`${n}: ${v}${unit}`}><span>{n}</span><div><i style={{ width: `calc((100% - 46px) * ${v / top})` }} /><b>{v}{unit}</b></div></div>)}</div> : <p className="mute">Nothing here for this period.</p>}</div>
  );
}
export const tally = (names: string[]) => Object.entries(Object.groupBy(names, (n) => n)).map(([n, x]) => [n, x!.length] as [string, number]);
export const Grades = ({ rows }: { rows: Row[] }) => <Bars keep title="Grades" hint="A is 85 or more, E is under 40." items={GRADES.map((g) => [g, rows.filter((r) => r.grade === g).length])} />;

export function LeadMix({ rows }: { rows: Row[] }) {
  const n = (k: LeadKind) => rows.filter((r) => r.lead === k).length, some = KINDS.filter((k) => n(k));
  return (
    <div className="card fig"><h2>Lead mix</h2><p className="small mute">{rows.length} calls</p>
      <div className="segs" role="img" aria-label={some.map((k) => `${LEADS[k]} ${share(n(k), rows.length)}%`).join(", ")}>{some.map((k) => <i key={k} className={`k-${k}`} style={{ flex: n(k) }} />)}</div>
      <table><tbody>{KINDS.map((k) => <tr key={k}><td><span className="legend"><span><i className={`k-${k}`} />{LEADS[k]}</span></span></td><td className="num">{n(k)}</td><td className="num mute">{share(n(k), rows.length)}%</td></tr>)}</tbody></table></div>
  );
}
