"use client";
import { ArrowLeftRight, AudioLines, Bell, BookOpen, CalendarCheck, CalendarDays, ChartColumn, CirclePlus, Flame, Lightbulb, ListChecks, MessageCircle, Mic, Monitor, Moon, Phone, PhoneForwarded, Repeat, Server, Sun, UserCog, Users, UsersRound, VolumeX, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, Fragment, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { nameOf, team, toRow, type Filters, type Row } from "@/lib/rows";
import { sampleRows } from "@/lib/samples";
import { CALL_TAGS, GOOD_TAGS, LEADS, ROLES, type Call, type LeadKind, type Person, type Role, type State } from "@/lib/types";
import { serviceSentThisMonth } from "@/lib/waba";

export { nameOf };

// ponytail: roles only change what is shown. There is no login, so add one with server-side checks before real use.
type NavLink = readonly [href: string, label: string, icon: LucideIcon];
const FOLLOW: NavLink[] = [["/calendar", "Calendar", CalendarDays], ["/reapproach", "Re-approach", PhoneForwarded], ["/followups", "Follow-ups", CalendarCheck], ["/whatsapp", "WhatsApp", MessageCircle]];
const STAFF: [string, NavLink[]][] = [
  ["WORKSPACE", [["/dashboard", "Overview", ChartColumn], ["/team", "People", UsersRound], ["/", "Calls", Mic], ["/leads", "Leads", Users], ...FOLLOW]],
  ["QUALITY", [["/loop", "Coaching Loop", Repeat], ["/insights", "Customer Insights", Lightbulb], ["/dead-air", "Dead Air", VolumeX], ["/transfers", "Call Transfers", ArrowLeftRight]]],
  ["SETUP", [["/new", "Add a Call", CirclePlus], ["/rules", "Scoring Rules", ListChecks], ["/facts", "Product Facts", BookOpen]]],
];
const NAV: Record<Role, [string, NavLink[]][]> = {
  caller: [["MY WORK", [["/dashboard", "My Dashboard", ChartColumn], ["/", "My Calls", Mic], ["/leads", "My Leads", Users], ...FOLLOW, ["/loop", "Coaching Loop", Repeat], ["/new", "Add a Call", CirclePlus]]]],
  manager: STAFF,
  // Admins run the company: they compare floors and managers and set things up. Coaching and chasing leads belong to managers.
  admin: [["COMPANY", [["/dashboard", "Company Overview", ChartColumn], ["/team", "Managers & Callers", UsersRound], ["/", "All Calls", Mic], ["/leads", "All Leads", Users], ["/insights", "Customer Insights", Lightbulb]]], STAFF[2], ["SYSTEM", [["/system", "System Health", Server], ["/people", "Access & Mapping", UserCog], ["/recordings", "Recordings", AudioLines]]]],
};
const allowed = (role: Role, path: string) =>
  NAV[role].some(([, links]) => links.some(([href]) => href === path)) || path.startsWith("/calls/");

type Ctx = State & { me: Person; rows: Row[]; serviceSent: number; filters: Filters; setFilters: (f: Filters) => void; refresh: () => Promise<void>; post: (path: string, body?: unknown) => Promise<void>; toast: (t: string) => void };
const Store = createContext<Ctx | null>(null);
export const useStore = () => useContext(Store)!;

export const busy = (c: Call) => ["queued", "transcribing", "analysing"].includes(c.status);
export const LeadTag = ({ lead }: { lead: LeadKind }) => <span className={`tag ${lead}`}>{LEADS[lead]}</span>;

export const Tags = ({ tags }: { tags: string[] }) => <>{tags.map((t) => <span key={t} className={`tag ${GOOD_TAGS.has(t) ? "good" : CALL_TAGS.includes(t) ? "hot" : ""}`}>{t}</span>)}</>;

export async function api<T = unknown>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, init).catch(() => { throw new Error("The server is not running."); });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Something went wrong.");
  return data;
}

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname(), router = useRouter();
  const [viewer, setViewer] = useState("");
  const [state, setState] = useState<State | null>(null);
  const [filters, setFilters] = useState<Filters>({});
  const [msg, setMsg] = useState("");
  const [theme, setTheme] = useState("light");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const toast = useCallback((t: string) => { setMsg(t); clearTimeout(timer.current); timer.current = setTimeout(() => setMsg(""), 5000); }, []);
  const refresh = useCallback(async () => { try { setState(await api<State>("/api/state")); } catch (e) { toast((e as Error).message); } }, [toast]);
  const post = useCallback(async (p: string, body: unknown = {}) => {
    await api(p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    await refresh();
  }, [refresh]);

  useEffect(() => { refresh(); setTheme(localStorage.theme ?? "light"); setViewer(localStorage.viewer ?? ""); }, [refresh]);
  const working = state?.calls.some(busy);
  useEffect(() => { if (!working) return; const t = setInterval(refresh, 1500); return () => clearInterval(t); }, [working, refresh]);
  const pick = (t: string) => {
    localStorage.theme = t; setTheme(t);
    document.documentElement.classList.toggle("dark", t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme:dark)").matches));
  };

  const people = state?.people ?? [];
  // "Manager" opens someone with a team of their own. The head manager sees the whole company and stays in the list.
  const first = (r: Role) => people.find((p) => p.role === r && (r !== "manager" || p.reportsTo)) ?? people.find((p) => p.role === r);
  const me = people.find((p) => p.id === viewer) ?? first("manager");
  const role = me?.role ?? "manager";
  const view = (id?: string) => { if (!id) return toast("Nobody has this role yet. Add someone in People & Roles."); localStorage.viewer = id; setViewer(id); setFilters({}); router.push("/dashboard"); };
  // A caller sees their own calls and a team lead sees their team's. Every page reads from here, so the filter lives in one place.
  const under = new Set(me?.role === "manager" && me.reportsTo ? team(me.id, people).map((p) => p.name) : []);
  const mine = (caller: string) => (role === "caller" ? caller === me?.name : role === "admin" || !me?.reportsTo || under.has(caller));
  const calls = state?.calls.filter((c) => mine(c.caller)) ?? [];
  const done = calls.filter((c) => c.status === "done" && c.lead && c.analysis);
  const samples = useMemo(() => (state ? sampleRows(state.people, new Date().setHours(18, 0, 0, 0)) : []), [state?.people]); // eslint-disable-line react-hooks/exhaustive-deps
  const rows: Row[] = [...done.map((c) => toRow(c, people)), ...samples.filter((s) => mine(s.caller))];
  const alerts = done.filter((c) => c.alert);
  const hot = rows.filter((r) => r.lead === "hot").length;

  return (
    <div className="shell">
      <aside className="side">
        <Link href="/dashboard" className="brand"><span className="tile"><Mic size={16} /></span>Sales Analyzer</Link>
        <nav aria-label="Main">
          {NAV[role].map(([title, links]) => [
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
          <div className="row" style={{ flexWrap: "nowrap" }}><span className="avatar">{me?.name[0]}</span><div style={{ lineHeight: 1.3 }}>{me?.name}<div className="small mute">{ROLES[role]}, demo</div></div></div>
        </div>
      </aside>
      <main className="main">
        <div className="top">
          {me && <div className="view">
            <div className="tabs" role="group" aria-label="View the app as">
              {(Object.keys(ROLES) as Role[]).map((r) => <button key={r} aria-pressed={r === role} onClick={() => view(first(r)?.id)}>{ROLES[r]}</button>)}
            </div>
            {people.filter((p) => p.role === role).length > 1 && <select className="in" aria-label="Person" value={me.id} onChange={(e) => view(e.target.value)}>{people.filter((p) => p.role === role).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}
          </div>}
          <>
          <Link className={`chip round ${alerts.length ? "ring" : ""}`} href={alerts[0] ? `/calls/${alerts[0].id}` : "/leads"} aria-label={`${alerts.length} alerts`} title={alerts.length ? "Customer needs a call" : "No alerts"}><Bell size={15} /></Link>
          <Link className="chip" href="/leads?lead=hot" aria-label={`${hot} hot leads`} title="Hot leads"><Flame size={15} className="flame" />{hot}</Link>
          <Link className="chip" href="/leads" aria-label={`${rows.length} calls scored`} title="Calls scored"><Phone size={14} />{rows.length}</Link></>
          <span className="avatar blue" aria-hidden="true">{me?.name[0]}</span>
        </div>
        {!state || !me ? <p className="mute">Loading…</p>
          : allowed(role, path) ? <Store value={{ ...state, calls, me, rows, serviceSent: serviceSentThisMonth(state.calls, Date.now()), filters, setFilters, refresh, post, toast }}><Fragment key={me.id}>{children}</Fragment></Store>
          : <><Head title="Not in this view" sub={`This page is not part of the ${ROLES[role].toLowerCase()} view.`} /><Link className="btn primary" href="/dashboard">Go to dashboard</Link></>}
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
        <tr key={r.key}>
          <td>{r.id ? <Link href={`/calls/${r.id}`}>{r.customer}</Link> : <>{r.customer} <span className="small mute">Sample</span></>}</td>
          <td>{r.caller}</td><td><LeadTag lead={r.lead} /></td><td>{r.stage}</td><td className="num">{r.score}</td>
        </tr>))}
      </tbody>
    </table></div>
  );
}
