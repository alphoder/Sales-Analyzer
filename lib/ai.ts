import { MODELS } from "./models.ts";

const COOLDOWN = 5 * 60_000;
const g = globalThis as unknown as { __cool?: Map<string, number> };
const cool = (g.__cool ??= new Map<string, number>());

type Schema = { type: string; required?: string[]; [k: string]: unknown };
export class UserError extends Error { // message is safe to show on screen
  status: number;
  constructor(message: string, status = 400) { super(message); this.status = status; }
}

export const obj = (properties: Record<string, unknown>): Schema => ({ type: "OBJECT", properties, required: Object.keys(properties) });
export const list = (items: unknown): Schema => ({ type: "ARRAY", items });
export const oneOf = (...values: string[]): Schema => ({ type: "STRING", enum: values });
export const str: Schema = { type: "STRING" };
export const int: Schema = { type: "INTEGER" };

/** Tries each model in order. A model that fails is skipped for 5 minutes, so an overloaded one does not slow every call. `chat` gives up sooner, because a customer is waiting. */
export async function askAI<T>(parts: unknown[], schema: Schema, thinkingLevel: "low" | "medium" | "high" = "low", chat = false): Promise<T> {
  const key = process.env.AI_API_KEY ?? process.env.GEMINI_API_KEY; // the second name is the one already set on the server
  if (!key) throw new UserError("The AI is not set up. Add AI_API_KEY to the server's settings.", 500);
  const body = JSON.stringify({
    contents: [{ parts }],
    generationConfig: { responseMimeType: "application/json", responseSchema: schema, thinkingConfig: { thinkingLevel } },
  });
  const ready = MODELS.filter((m) => (cool.get(m) ?? 0) < Date.now());
  const order = [...ready, ...MODELS.filter((m) => !ready.includes(m))];
  if (!chat) order.push(...order.slice(-2)); // when every model is overloaded, give the last two one more try
  let error = "";
  for (const [i, model] of order.entries()) {
    if (i >= MODELS.length) await new Promise((r) => setTimeout(r, 4000));
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST", body, headers: { "x-goog-api-key": key, "Content-Type": "application/json" }, signal: AbortSignal.timeout(chat ? 12_000 : 45_000),
      });
      const data = await res.json();
      if (res.status === 401 || res.status === 403) { console.error(`AI key refused: ${data.error?.message}`); throw new UserError("The AI service refused the key. Check AI_API_KEY in the server's settings.", 502); }
      if (!res.ok) throw new Error(`${res.status} ${data.error?.message}`);
      const cand = data.candidates?.[0];
      if (cand?.finishReason !== "STOP") throw new Error(`stopped early (${cand?.finishReason ?? "no answer"})`);
      const out = JSON.parse(cand.content.parts.filter((p: { thought?: boolean }) => !p.thought).map((p: { text?: string }) => p.text ?? "").join(""));
      const missing = schema.required?.filter((k) => !(k in out));
      if (missing?.length) throw new Error(`left out ${missing}`);
      cool.delete(model);
      return out;
    } catch (e) {
      if (e instanceof UserError) throw e;
      error = e instanceof Error ? e.message : String(e);
      cool.set(model, Date.now() + COOLDOWN);
      console.error(`${model} failed: ${error.slice(0, 200)}`);
    }
  }
  throw new UserError("The AI service is busy. Try again in a minute.", 502);
}
