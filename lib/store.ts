import fs from "node:fs";
import path from "node:path";
import { DEFAULT_FACTS, DEFAULT_RUBRIC } from "./defaults";
import type { Call, State } from "./types";

// ponytail: one JSON file and one Node process. Move to Postgres and a job queue for real call volume.
const DIR = path.join(process.cwd(), "data");
const FILE = path.join(DIR, "state.json");
const g = globalThis as unknown as { __state?: State };

export function state(): State {
  if (!g.__state) {
    g.__state = fs.existsSync(FILE) ? (JSON.parse(fs.readFileSync(FILE, "utf8")) as State) : { calls: [], rubric: DEFAULT_RUBRIC, facts: DEFAULT_FACTS };
    for (const c of g.__state.calls)
      if (["queued", "transcribing", "analysing"].includes(c.status)) Object.assign(c, { status: "error", error: "Processing was interrupted. Try again." });
  }
  return g.__state;
}

export function save() {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(FILE + ".tmp", JSON.stringify(state(), null, 1));
  fs.renameSync(FILE + ".tmp", FILE);
}

export const findCall = (id: string): Call | undefined => state().calls.find((c) => c.id === id);
export const audioPath = (id: string) => path.join(DIR, id); // ids are server-made UUIDs, checked with findCall first
export const saveAudio = (id: string, bytes: Uint8Array) => {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(audioPath(id), bytes);
};
