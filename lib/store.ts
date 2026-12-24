import { AsyncLocalStorage } from "node:async_hooks";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import demo from "../demo/call.json";
import { interrupted, open, write, type Session } from "./db";
import { DEFAULT_FACTS, DEFAULT_PEOPLE, DEFAULT_RUBRIC } from "./defaults";
import { DAY, iso } from "./rows";
import type { Analysis, Call, State } from "./types";

// With DATABASE_URL, data lives in Postgres and each request works on its own copy. Without it, one JSON file and one Node process.
// Vercel only lets us write to its temp folder, so without a database changes there disappear when the server sleeps.
// ponytail: recordings stay on disk. Move them to object storage, with a job queue, for real call volume.
const DIR = process.env.VERCEL ? path.join(os.tmpdir(), "sales-analyzer") : path.join(process.cwd(), "data");
const FILE = path.join(DIR, "state.json");
const g = globalThis as unknown as { __state?: State };
const session = new AsyncLocalStorage<Session>();

const blank = "Not mentioned";
const EMPTY = {
  version: 1, remark: "Callback requested", product: blank, competitor: "", sentiment: { start: "neutral", end: "neutral" }, reapproach: { when: "this_week", reason: "", opening_line: "" },
  person_marks: [], call_marks: [], asks: [], factors: [], lead_score: null, missing: [], to_hot: "", avoid: "", person: { style: "", priorities: "", worries: "", decides: "", approach: "" }, plan: [],
  story: "", turning: null, next_time: [], keep: "", drill: { title: "", text: "" }, objections: [], signals: [], followups: [], transfer: { happened: false, to: "" },
};
/** Fills fields that files saved by earlier versions do not have. */
function upgrade(s: State) {
  s.autoSend ??= false;
  if (!s.people?.some((p) => p.reportsTo !== undefined)) s.people = DEFAULT_PEOPLE;
  for (const c of s.calls) {
    c.calledAt ??= c.created;
    c.silences ??= null;
    if (c.analysis) c.analysis = { ...EMPTY, ...c.analysis, customer: { ...c.analysis.customer, profession: c.analysis.customer.profession ?? blank, age_group: c.analysis.customer.age_group ?? blank } } as Analysis;
  }
}

/** The invented demo call, moved to within the last day so its follow-up dates still make sense. */
function demoCall(): Call {
  const c = structuredClone(demo) as unknown as Call, days = Math.floor((Date.now() - c.calledAt) / DAY);
  c.calledAt += days * DAY; c.created = c.calledAt;
  c.analysis!.followups = c.analysis!.followups.map((f) => (f.due_date ? { ...f, due_date: iso(Date.parse(`${f.due_date}T12:00:00`) + days * DAY) } : f));
  return c;
}

const first = (): State => (fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, "utf8")) : { calls: [demoCall()], rubric: DEFAULT_RUBRIC, facts: DEFAULT_FACTS, people: DEFAULT_PEOPLE, autoSend: false });

/** Every request runs inside this, including work it leaves running with after(). */
export const withState = async <T>(fn: () => Promise<T>): Promise<T> => (process.env.DATABASE_URL ? session.run(await open(first, upgrade), fn) : fn());

export function state(): State {
  const s = session.getStore();
  if (s) return s.state;
  if (!g.__state) {
    g.__state = first();
    upgrade(g.__state);
    g.__state.calls.forEach(interrupted);
  }
  return g.__state;
}

/** Always await this: Vercel may stop the server as soon as a request ends. */
export async function save() {
  const s = session.getStore();
  if (s) return write(s);
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(FILE + ".tmp", JSON.stringify(state(), null, 1));
  fs.renameSync(FILE + ".tmp", FILE);
}

export const findCall = (id: string): Call | undefined => state().calls.find((c) => c.id === id);
export const audioPath = (id: string) => (id === demo.id ? path.join(process.cwd(), "demo", "demo_call.mp3") : path.join(DIR, id)); // ids are server-made UUIDs, checked with findCall first
export const removeCall = async (id: string) => {
  if (id !== demo.id) fs.rmSync(audioPath(id), { force: true });
  state().calls = state().calls.filter((c) => c.id !== id);
  await save();
};
export const saveAudio = (id: string, bytes: Uint8Array) => {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(audioPath(id), bytes);
};
