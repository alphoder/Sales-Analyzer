import pg from "pg";
import type { Call, State } from "./types.ts";

// One row per call plus one for settings, so people working on different calls never touch the same row.
// ponytail: every request reads all rows. Query by page once there are thousands of calls.
type Fields = Record<string, string>; // each top-level field as JSON, so a change is a string comparison
export type Session = { state: State; saved: Map<string, Fields> };
const g = globalThis as unknown as { __pool?: pg.Pool };
function pool() {
  if (!g.__pool) {
    g.__pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 3, connectionTimeoutMillis: 10_000 });
    g.__pool.on("error", (e) => console.error("database connection dropped:", e.message));
  }
  return g.__pool;
}

const fields = (o: object): Fields => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => [k, JSON.stringify(v)]));
const json = (f: Fields) => `{${Object.entries(f).map(([k, v]) => `${JSON.stringify(k)}:${v}`).join(",")}}`;
const rowsOf = ({ calls, ...settings }: State) => new Map([["settings", fields(settings)], ...calls.map((c) => [`call:${c.id}`, fields(c)] as [string, Fields])]);
const insert = (key: string, f: Fields) => pool().query("insert into sales_analyzer (key, value) values ($1, $2::jsonb) on conflict (key) do nothing", [key, json(f)]);

type DbRow = { key: string; value: unknown; idle: boolean };
/** Reads everything. An empty database is filled from `seed` first. */
export async function open(seed: () => State, upgrade: (s: State) => void): Promise<Session> {
  const read = async () => (await pool().query<DbRow>("select key, value, updated_at < now() - interval '10 minutes' as idle from sales_analyzer")).rows;
  let rows = await read().catch(async (e) => {
    if (e.code !== "42P01") throw e; // the table does not exist yet
    await pool().query("create table if not exists sales_analyzer (key text primary key, value jsonb not null, updated_at timestamptz not null default now())").catch((x) => { if (x.code !== "23505" && x.code !== "42P07") throw x; }); // another server just made it
    return [] as DbRow[];
  });
  if (!rows.some((r) => r.key === "settings")) {
    // Settings go last: they mark the seed as complete.
    for (const [key, f] of [...rowsOf(seed())].reverse()) await insert(key, f);
    rows = await read();
  }
  const calls = rows.filter((r) => r.key !== "settings").map((r) => ({ call: r.value as Call, idle: r.idle })).sort((a, b) => b.call.created - a.call.created);
  const state = { ...(rows.find((r) => r.key === "settings")!.value as Omit<State, "calls">), calls: calls.map((c) => c.call) } as State;
  upgrade(state);
  const saved = rowsOf(state);
  // Nothing takes ten minutes, so the server working on this call has gone.
  for (const { call, idle } of calls) if (idle) interrupted(call);
  return { state, saved };
}

export function interrupted(c: Call) {
  if (["queued", "transcribing", "analysing"].includes(c.status)) Object.assign(c, c.analysis && c.lead ? { status: "done", error: "The new analysis was interrupted, so this is the previous report." } : { status: "error", error: "Processing was interrupted. Try again." });
}

/** Writes only what this session changed, field by field, so a slow AI answer cannot undo someone else's edit. */
export async function write(s: Session) {
  const now = rowsOf(s.state);
  for (const [key, f] of now) {
    const old = s.saved.get(key);
    if (!old) { await insert(key, f); continue; }
    const patch = Object.fromEntries(Object.entries(f).filter(([k, v]) => old[k] !== v));
    // An update, not an upsert: a call deleted meanwhile must stay deleted.
    if (Object.keys(patch).length) await pool().query("update sales_analyzer set value = value || $2::jsonb, updated_at = now() where key = $1", [key, json(patch)]);
  }
  for (const key of s.saved.keys()) if (!now.has(key)) await pool().query("delete from sales_analyzer where key = $1", [key]);
  s.saved = now;
}
const AUDIO = "create table if not exists sales_audio (key text primary key, data bytea not null)";
/** Web servers forget files, so short recordings are kept here too. ponytail: use object storage once there are more than a few. */
export async function putAudio(id: string, bytes: Uint8Array) {
  await pool().query(AUDIO).catch((x) => { if (x.code !== "23505" && x.code !== "42P07") throw x; });
  await pool().query("insert into sales_audio (key, data) values ($1, $2) on conflict (key) do nothing", [id, Buffer.from(bytes)]);
}
const noTable = (e: { code?: string }) => { if (e.code !== "42P01") throw e; return { rows: [] as { data: Buffer }[] }; };
export const getAudio = async (id: string) => (await pool().query<{ data: Buffer }>("select data from sales_audio where key = $1", [id]).catch(noTable)).rows[0]?.data;
export const dropAudio = async (id: string) => { await pool().query("delete from sales_audio where key = $1", [id]).catch(noTable); };
export const close = () => pool().end();
