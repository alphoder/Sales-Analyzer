import { AsyncLocalStorage } from "node:async_hooks";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import demo from "../demo/calls.json";
import { moveDates, openers } from "./agent";
import { dropAudio, getAudio, interrupted, open, putAudio, write, type Session } from "./db";
import { DEFAULT_FACTS, DEFAULT_PEOPLE, DEFAULT_RUBRIC, OLD_FACTS } from "./defaults";
import { UserError } from "./ai";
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
const OLD_NAME = /(?:Suraksha|सुरक्षा),? (?:First|फर्स्ट)(?: (?:Insurance|इंश्योरेंस|इन्शुरन्स))?/i;
/** Fills fields that files saved by earlier versions do not have. */
function upgrade(s: State) {
  if (s.facts === OLD_FACTS) s.facts = DEFAULT_FACTS;
  if (!s.people?.some((p) => p.reportsTo !== undefined)) s.people = DEFAULT_PEOPLE;
  for (const c of s.calls) {
    // Demo calls saved before the company name was corrected.
    const was = isDemo(c.id) && JSON.stringify(c);
    if (was && OLD_NAME.test(was)) Object.assign(c, JSON.parse(was.replace(new RegExp(OLD_NAME, "g"), "SMC Insurance")), { turns: DEMOS.find((d) => d.id === c.id)!.turns });
    // Earlier versions also saved which AI model was used.
    delete (c as { transcribedBy?: string }).transcribedBy;
    if (c.analysis) delete (c.analysis as { model?: string }).model;
    c.calledAt ??= c.created;
    c.silences ??= null;
    c.draftOptions ??= [];
    if (c.analysis) c.analysis = { ...EMPTY, ...c.analysis, customer: { ...c.analysis.customer, profession: c.analysis.customer.profession ?? blank, age_group: c.analysis.customer.age_group ?? blank } } as Analysis;
    if (!c.chat.length) c.draftOptions = openers(c);
  }
}

const DEMOS = demo as unknown as Call[], isDemo = (id: string) => DEMOS.some((d) => d.id === id);
/** The six invented demo customers, moved by whole days so the newest call was within the last day and follow-up dates still make sense. */
function demoCalls(): Call[] {
  const days = Math.floor((Date.now() - Math.max(...DEMOS.map((c) => c.calledAt))) / DAY), move = (d: string) => (d ? iso(Date.parse(`${d}T12:00:00`) + days * DAY) : d);
  return structuredClone(DEMOS).map((c) => {
    c.chat = JSON.parse(moveDates(JSON.stringify(c.chat), days, new Date(c.calledAt).getFullYear()));
    c.calledAt += days * DAY; c.created = c.calledAt;
    c.chat.forEach((m) => { m.at += days * DAY; });
    c.analysis!.followups.forEach((f) => { f.due_date = move(f.due_date); });
    if (c.policy) c.policy.renews = move(c.policy.renews);
    return c;
  });
}
/** Adds each demo customer once, so one that is deleted stays deleted. In a database this must run after its copy is noted, or the new rows would not be saved. */
function addDemos(s: State) {
  const calls = demoCalls().filter((d) => !s.demos?.includes(d.id) && !s.calls.some((c) => c.id === d.id));
  upgrade({ ...s, calls });
  s.calls = [...s.calls, ...calls].sort((a, b) => b.created - a.created);
  s.demos = DEMOS.map((d) => d.id);
}

const first = (): State => (fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, "utf8")) : { calls: [], rubric: DEFAULT_RUBRIC, facts: DEFAULT_FACTS, people: DEFAULT_PEOPLE });

/** Every request runs inside this, including work it leaves running with after(). */
export const withState = async <T>(fn: () => Promise<T>): Promise<T> => {
  if (!process.env.DATABASE_URL) return fn();
  const s = await open(first, upgrade);
  addDemos(s.state);
  return session.run(s, fn);
};

export function state(): State {
  const s = session.getStore();
  if (s) return s.state;
  if (!g.__state) {
    g.__state = first();
    upgrade(g.__state);
    addDemos(g.__state);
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
const audioPath = (id: string) => (isDemo(id) ? path.join(process.cwd(), "demo", `${id}.mp3`) : path.join(DIR, id)); // ids are server-made UUIDs, checked with findCall first
export const removeCall = async (id: string) => {
  if (!isDemo(id)) {
    fs.rmSync(audioPath(id), { force: true });
    if (process.env.DATABASE_URL) await dropAudio(id);
  }
  state().calls = state().calls.filter((c) => c.id !== id);
  await save();
};
export async function saveAudio(id: string, bytes: Uint8Array) {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(audioPath(id), bytes);
  if (process.env.DATABASE_URL && bytes.length <= 10 * 1024 * 1024) await putAudio(id, bytes);
}
/** The recording's path, after fetching it from the database if this server does not have the file. */
export async function audioFile(id: string) {
  const file = audioPath(id);
  if (fs.existsSync(file)) return file;
  const bytes = process.env.DATABASE_URL && (await getAudio(id));
  if (!bytes) throw new UserError("This recording is kept on the computer it was added from.", 404);
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(file, bytes);
  return file;
}
