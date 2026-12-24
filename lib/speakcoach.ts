import { UserError } from "./gemini.ts";

export type Scenario = { id: string; title: string; url: string };

const API = "https://api.wisdora.com/api/v1", APP = "https://speak.wisdora.com/";
const HOUR = 3_600_000;
const g = globalThis as unknown as { __practice?: Map<string, { at: number; found: Scenario[] }> };
const cache = (g.__practice ??= new Map()); // the limit is 60 requests a minute, and the same few rules are asked for again and again

/** Finds scenarios that train a weakness. Send only general wording here: never a customer's or a caller's details. */
export async function findPractice(weakness: string, limit = 5): Promise<Scenario[]> {
  const key = process.env.SPEAKCOACH_API_KEY;
  if (!key) throw new UserError("SpeakCoach is not connected. Add SPEAKCOACH_API_KEY to .env.local and restart.", 503);
  const text = weakness.trim().slice(0, 500), hit = cache.get(text);
  if (hit && Date.now() - hit.at < HOUR) return hit.found;
  const res = await fetch(`${API}/scenarios/search?${new URLSearchParams({ weakness: text, limit: String(limit) })}`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(10_000) })
    .catch(() => { throw new UserError("Could not reach SpeakCoach. Try again.", 502); });
  if (res.status === 401) throw new UserError("SpeakCoach refused the key. Check SPEAKCOACH_API_KEY.", 502);
  if (res.status === 404) throw new UserError("The SpeakCoach partner API is not live at its address yet.", 502);
  if (res.status === 429) throw new UserError("SpeakCoach is busy. Try again in a minute.", 502);
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.success || !Array.isArray(body.data)) throw new UserError("SpeakCoach could not answer. Try again.", 502);
  const found = body.data.flatMap((s: Partial<Scenario> | null): Scenario[] =>
    typeof s?.url === "string" && s.url.startsWith(APP) // only ever link to SpeakCoach itself
      ? [{ id: String(s.id), title: String(s.title ?? "Practice"), url: s.url }]
      : []);
  cache.set(text, { at: Date.now(), found });
  return found;
}
