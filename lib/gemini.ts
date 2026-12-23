const MODELS = ["gemini-4-hydrogen", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"]; // first choice, then backups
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

/** Tries each model in order. A model that fails is skipped for 5 minutes, so an overloaded one does not slow every call. */
export async function gemini<T>(parts: unknown[], schema: Schema): Promise<T & { model: string }> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new UserError("No Gemini key. Add GEMINI_API_KEY to .env.local and restart.", 500);
  const body = JSON.stringify({
    contents: [{ parts }],
    generationConfig: { responseMimeType: "application/json", responseSchema: schema, thinkingConfig: { thinkingLevel: "low" } },
  });
  const ready = MODELS.filter((m) => (cool.get(m) ?? 0) < Date.now());
  const order = [...ready, ...MODELS.filter((m) => !ready.includes(m))];
  let error = "";
  for (const model of order) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST", body, headers: { "x-goog-api-key": key, "Content-Type": "application/json" }, signal: AbortSignal.timeout(75_000),
      });
      const data = await res.json();
      if (res.status === 401 || res.status === 403) throw new UserError(`Gemini refused the key: ${data.error?.message}`, 502);
      if (!res.ok) throw new Error(`${res.status} ${data.error?.message}`);
      const cand = data.candidates?.[0];
      if (cand?.finishReason !== "STOP") throw new Error(`stopped early (${cand?.finishReason ?? "no answer"})`);
      const out = JSON.parse(cand.content.parts.filter((p: { thought?: boolean }) => !p.thought).map((p: { text?: string }) => p.text ?? "").join(""));
      const missing = schema.required?.filter((k) => !(k in out));
      if (missing?.length) throw new Error(`left out ${missing}`);
      cool.delete(model);
      return { ...out, model };
    } catch (e) {
      if (e instanceof UserError) throw e;
      error = e instanceof Error ? e.message : String(e);
      cool.set(model, Date.now() + COOLDOWN);
      console.error(`${model} failed: ${error.slice(0, 200)}`);
    }
  }
  throw new UserError(`All three Gemini models failed. Last error: ${error.slice(0, 200)}`, 502);
}
