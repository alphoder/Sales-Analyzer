import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import demo from "../demo/call.json";
import { DEFAULT_FACTS, DEFAULT_PEOPLE, DEFAULT_RUBRIC } from "./defaults";
import { DAY, iso } from "./rows";
import type { Analysis, Call, State } from "./types";

// ponytail: one JSON file and one Node process. Move to Postgres and a job queue for real call volume.
// ponytail: Vercel only lets us write to its temp folder, so changes there disappear when the server sleeps. Add a database to keep them.
const DIR = process.env.VERCEL ? path.join(os.tmpdir(), "sales-analyzer") : path.join(process.cwd(), "data");
const FILE = path.join(DIR, "state.json");
const g = globalThis as unknown as { __state?: State };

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

export function state(): State {
  if (!g.__state) {
    g.__state = fs.existsSync(FILE) ? (JSON.parse(fs.readFileSync(FILE, "utf8")) as State) : { calls: [demoCall()], rubric: DEFAULT_RUBRIC, facts: DEFAULT_FACTS, people: DEFAULT_PEOPLE, autoSend: false };
    upgrade(g.__state);
    for (const c of g.__state.calls)
      if (["queued", "transcribing", "analysing"].includes(c.status)) Object.assign(c, c.analysis && c.lead ? { status: "done", error: "The new analysis was interrupted, so this is the previous report." } : { status: "error", error: "Processing was interrupted. Try again." });
  }
  return g.__state;
}

export function save() {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(FILE + ".tmp", JSON.stringify(state(), null, 1));
  fs.renameSync(FILE + ".tmp", FILE);
}

export const findCall = (id: string): Call | undefined => state().calls.find((c) => c.id === id);
export const audioPath = (id: string) => (id === demo.id ? path.join(process.cwd(), "demo", "demo_call.mp3") : path.join(DIR, id)); // ids are server-made UUIDs, checked with findCall first
export const removeCall = (id: string) => {
  if (id !== demo.id) fs.rmSync(audioPath(id), { force: true });
  state().calls = state().calls.filter((c) => c.id !== id);
  save();
};
export const saveAudio = (id: string, bytes: Uint8Array) => {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(audioPath(id), bytes);
};
