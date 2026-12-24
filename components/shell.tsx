"use client";
import { ArrowLeftRight, AudioLines, Bell, BookOpen, CalendarCheck, CalendarDays, CirclePlus, Dumbbell, Ellipsis, Flame, House, Lightbulb, ListChecks, MessageCircle, Mic, Monitor, Moon, PhoneCall, Server, Sun, UserCog, Users, UsersRound, VolumeX, type LucideIcon } from "lucide-react";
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
const HOME: NavLink = ["/dashboard", "Home", House], CALL: NavLink = ["/reapproach", "Call now", PhoneCall], CUSTOMERS: NavLink = ["/leads", "Customers", Users], CHAT: NavLink = ["/whatsapp", "WhatsApp", MessageCircle], PRACTICE: NavLink = ["/loop", "Practice", Dumbbell];
const CALLS: NavLink = ["/calls", "Calls", Mic], DAY: NavLink[] = [["/calendar", "Calendar", CalendarDays], ["/followups", "Promises", CalendarCheck], ["/new", "Add a call", CirclePlus]];
/** Five everyday pages stay in view. Everything else is one press away under More. */
const MAIN: Record<Role, NavLink[]> = { caller: [HOME, CALL, CUSTOMERS, CHAT, PRACTICE], manager: [HOME, CALL, ["/team", "Team", UsersRound], CUSTOMERS, CHAT], admin: [HOME, CALL, ["/team", "Team", UsersRound], CUSTOMERS, CHAT] };
const STAFF: [string, NavLink[]][] = [
  ["Every day", [CALLS, ...DAY]],
  ["Learn", [PRACTICE, ["/insights", "What customers say", Lightbulb], ["/dead-air", "Silent time", VolumeX], ["/transfers", "Passed-on calls", ArrowLeftRight]]],
  ["Settings", [["/rules", "Call rules", ListChecks], ["/facts", "Product facts", BookOpen]]],
];
const MORE: Record<Role, [string, NavLink[]][]> = {
  caller: [["Every day", [CALLS, ...DAY]]],
  manager: STAFF,
  admin: [...STAFF, ["Admin", [["/people", "People and roles", UserCog], ["/recordings", "Recordings", AudioLines], ["/system", "System check", Server]]]],
};
const here = (href: string, path: string) => path === href || path.startsWith(`${href}/`);
const allowed = (role: Role, path: string) => [...MAIN[role], ...MORE[role].flatMap(([, l]) => l)].some(([href]) => here(href, path));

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
  const [viewer, setViewer] = useState("manager");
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

  useEffect(() => { refresh(); setTheme(localStorage.theme ?? "light"); setViewer(localStorage.viewer ?? "manager"); }, [refresh]);
  const working = state?.calls.some(busy);
  useEffect(() => { if (!working) return; const t = setInterval(refresh, 1500); return () => clearInterval(t); }, [working, refresh]);
  const pick = (t: string) => {
    localStorage.theme = t; setTheme(t);
    document.documentElement.classList.toggle("dark", t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme:dark)").matches));
  };

  const people = state?.people ?? [];
  const me = people.find((p) => p.id === viewer) ?? people.find((p) => p.role === "manager");
  const role = me?.role ?? "manager";
  const view = (id?: string) => { if (!id) return toast("Nobody has this role yet. Add someone in People and roles."); localStorage.viewer = id; setViewer(id); setFilters({}); router.push("/dashboard"); };
  // A caller sees their own calls and a team lead sees their team's. Every page reads from here, so the filter lives in one place.
  const under = new Set(me?.role === "manager" && me.reportsTo ? team(me.id, people).map((p) => p.name) : []);
  const mine = (caller: string) => (role === "caller" ? caller === me?.name : role === "admin" || !me?.reportsTo || under.has(caller));
  const calls = state?.calls.filter((c) => mine(c.caller)) ?? [];
  const done = calls.filter((c) => c.status === "done" && c.lead && c.analysis);
  const samples = useMemo(() => (state ? sampleRows(state.people, new Date().setHours(18, 0, 0, 0)) : []), [state?.people]); // eslint-disable-line react-hooks/exhaustive-deps
  const rows: Row[] = [...done.map((c) => toRow(c, people)), ...samples.filter((s) => mine(s.caller))];
  const alerts = done.filter((c) => c.alert);
  const hot = rows.filter((r) => r.lead === "hot").length;

  const extra = MORE[role].flatMap(([, l]) => l);
  // On a phone the More menu covers the page, so it closes once something is chosen.
  const item = ([href, label, Icon]: NavLink) => <Link key={href} href={href} aria-current={here(href, path) ? "page" : undefined} onClick={(e) => { const d = e.currentTarget.closest("details"); if (d && innerWidth <= 820) d.open = false; }}><Icon size={20} />{label}</Link>;

  return (
    <div className="shell">
      <aside className="side">
        <Link href="/dashboard" className="brand"><span className="tile"><Mic size={16} /></span>Sales Analyzer</Link>
        <nav aria-label="Main">
          {MAIN[role].map(item)}
          <details className="more"><summary className={extra.some(([href]) => here(href, path)) ? "on" : ""}><Ellipsis size={20} />More</summary>
            <div>{MORE[role].map(([title, links]) => <section key={title} aria-label={title}><h2>{title}</h2>{links.map(item)}</section>)}</div></details>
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
              {(Object.keys(ROLES) as Role[]).map((r) => <button key={r} aria-pressed={r === role} onClick={() => view(people.find((p) => p.role === r)?.id)}>{ROLES[r]}</button>)}
            </div>
            {people.filter((p) => p.role === role).length > 1 && <select className="in" aria-label="Person" value={me.id} onChange={(e) => view(e.target.value)}>{people.filter((p) => p.role === role).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}
          </div>}
          {alerts[0] && <Link className="chip ring" href={`/calls/${alerts[0].id}`}><Bell size={16} />{alerts.length} {alerts.length === 1 ? "needs" : "need"} you</Link>}
          <Link className="chip" href="/leads?lead=hot"><Flame size={16} className="flame" />{hot} hot</Link>
        </div>
        {!state || !me ? <p className="mute">Loading…</p>
          : allowed(role, path) ? <Store value={{ ...state, calls, me, rows, serviceSent: serviceSentThisMonth(state.calls, Date.now()), filters, setFilters, refresh, post, toast }}><Fragment key={me.id}>{children}</Fragment></Store>
          : <><Head title="This page is not for you" sub={`It is not part of the ${ROLES[role].toLowerCase()} view.`} /><Link className="btn primary" href="/dashboard">Go home</Link></>}
      </main>
      <div id="toast" role="status">{msg}</div>
    </div>
  );
}

export function Head({ title, sub, children }: { title: React.ReactNode; sub: string; children?: React.ReactNode }) {
  return <div className="head"><div><h1>{title}</h1><p>{sub}</p></div>{children && <div className="row">{children}</div>}</div>;
}

export function LeadTable({ rows }: { rows: Row[] }) {
  if (!rows.length) return <p className="mute">Nobody here yet.</p>;
  return (
    <div className="scroll"><table>
      <thead><tr><th>Customer</th><th>Caller</th><th>Interest</th><th>Stage</th><th className="num">Score</th></tr></thead>
      <tbody>{rows.map((r) => (
        <tr key={r.key}>
          <td>{r.id ? <Link href={`/calls/${r.id}`}>{r.customer}</Link> : <>{r.customer} <span className="small mute">Sample</span></>}</td>
          <td>{r.caller}</td><td><LeadTag lead={r.lead} /></td><td>{r.stage}</td><td className="num">{r.score}</td>
        </tr>))}
      </tbody>
    </table></div>
  );
}
