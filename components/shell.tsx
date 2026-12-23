"use client";
import { Bell, BookOpen, ChartColumn, CirclePlus, Flame, ListChecks, Mic, Monitor, Moon, Phone, Sun, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { SAMPLES } from "@/lib/defaults";
import type { Call, LeadKind, State } from "@/lib/types";
import { LEADS } from "@/lib/types";

const NAV = [
  ["ANALYSE", [["/", "Calls", Mic], ["/new", "Add a Call", CirclePlus]]],
  ["TEAM", [["/dashboard", "Dashboard", ChartColumn], ["/leads", "Leads", Users]]],
  ["SETUP", [["/rules", "Scoring Rules", ListChecks], ["/facts", "Product Facts", BookOpen]]],
] as const;

export type Row = { id?: string; customer: string; caller: string; lead: LeadKind; score: number; stage: string; weak: string[] };
type Ctx = State & { rows: Row[]; refresh: () => Promise<void>; post: (path: string, body?: unknown) => Promise<void>; toast: (t: string) => void };
const Store = createContext<Ctx | null>(null);
export const useStore = () => useContext(Store)!;

export const busy = (c: Call) => ["queued", "transcribing", "analysing"].includes(c.status);
export const nameOf = (c: Call) => (c.analysis && !/^(not mentioned|unknown)?$/i.test(c.analysis.customer.name.trim()) ? c.analysis.customer.name : c.file);
export const LeadTag = ({ lead }: { lead: LeadKind }) => <span className={`tag ${lead}`}>{LEADS[lead]}</span>;

export async function api<T = unknown>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, init).catch(() => { throw new Error("The server is not running."); });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Something went wrong.");
  return data;
}

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [state, setState] = useState<State | null>(null);
  const [msg, setMsg] = useState("");
  const [theme, setTheme] = useState("light");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const toast = useCallback((t: string) => { setMsg(t); clearTimeout(timer.current); timer.current = setTimeout(() => setMsg(""), 5000); }, []);
  const refresh = useCallback(async () => { try { setState(await api<State>("/api/state")); } catch (e) { toast((e as Error).message); } }, [toast]);
  const post = useCallback(async (p: string, body: unknown = {}) => {
    await api(p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    await refresh();
  }, [refresh]);

  useEffect(() => { refresh(); setTheme(localStorage.theme ?? "light"); }, [refresh]);
  const working = state?.calls.some(busy);
  useEffect(() => { if (!working) return; const t = setInterval(refresh, 1500); return () => clearInterval(t); }, [working, refresh]);
  const pick = (t: string) => {
    localStorage.theme = t; setTheme(t);
    document.documentElement.classList.toggle("dark", t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme:dark)").matches));
  };

  const done = state?.calls.filter((c) => c.status === "done" && c.lead && c.analysis) ?? [];
  const rows: Row[] = [
    ...done.map((c) => ({ id: c.id, customer: nameOf(c), caller: c.caller, lead: c.lead!.category, score: c.analysis!.score, stage: c.stage, weak: [...new Set(c.analysis!.mistakes.map((m) => m.criterion_id))] })),
    ...SAMPLES,
  ];
  const alerts = done.filter((c) => c.alert);
  const hot = rows.filter((r) => r.lead === "hot").length;

  return (
    <div className="shell">
      <aside className="side">
        <Link href="/" className="brand"><span className="tile"><Mic size={16} /></span>Sales Analyzer</Link>
        <nav aria-label="Main">
          {NAV.map(([title, links]) => [
            <h2 key={title}>{title}</h2>,
            ...links.map(([href, label, Icon]) => (
              <Link key={href} href={href} aria-current={path === href || (href === "/" && path.startsWith("/calls")) ? "page" : undefined}><Icon size={16} />{label}</Link>
            )),
          ])}
        </nav>
        <div className="foot">
          <div className="theme" role="group" aria-label="Theme">
            {([["light", Sun], ["dark", Moon], ["system", Monitor]] as const).map(([t, Icon]) => (
              <button key={t} aria-label={`${t} theme`} aria-pressed={theme === t} onClick={() => pick(t)}><Icon size={14} /></button>
            ))}
          </div>
          <div className="row" style={{ flexWrap: "nowrap" }}><span className="avatar">D</span><div style={{ lineHeight: 1.3 }}>Demo Manager<div className="small mute">Demo, WhatsApp simulated</div></div></div>
        </div>
      </aside>
      <main className="main">
        <div className="top">
          <Link className={`chip round ${alerts.length ? "ring" : ""}`} href={alerts[0] ? `/calls/${alerts[0].id}` : "/leads"} aria-label={`${alerts.length} alerts`} title={alerts.length ? "Customer needs a call" : "No alerts"}><Bell size={15} /></Link>
          <Link className="chip" href="/leads?lead=hot" aria-label={`${hot} hot leads`} title="Hot leads"><Flame size={15} className="flame" />{hot}</Link>
          <Link className="chip" href="/leads" aria-label={`${rows.length} calls scored`} title="Calls scored"><Phone size={14} />{rows.length}</Link>
          <span className="avatar blue" aria-hidden="true">D</span>
        </div>
        {state ? <Store value={{ ...state, rows, refresh, post, toast }}>{children}</Store> : <p className="mute">Loading…</p>}
      </main>
      <div id="toast" role="status">{msg}</div>
    </div>
  );
}

export function Head({ title, sub, children }: { title: React.ReactNode; sub: string; children?: React.ReactNode }) {
  return <div className="head"><div><h1>{title}</h1><p>{sub}</p></div>{children && <div className="row">{children}</div>}</div>;
}

export function LeadTable({ rows }: { rows: Row[] }) {
  if (!rows.length) return <p className="mute">No leads here yet.</p>;
  return (
    <div className="scroll"><table>
      <thead><tr><th>Customer</th><th>Caller</th><th>Lead</th><th>Stage</th><th className="num">Score</th></tr></thead>
      <tbody>{rows.map((r) => (
        <tr key={r.id ?? r.customer}>
          <td>{r.id ? <Link href={`/calls/${r.id}`}>{r.customer}</Link> : <>{r.customer} <span className="small mute">Sample</span></>}</td>
          <td>{r.caller}</td><td><LeadTag lead={r.lead} /></td><td>{r.stage}</td><td className="num">{r.score}</td>
        </tr>))}
      </tbody>
    </table></div>
  );
}
