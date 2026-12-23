import type { Analysis, Rule, Turn } from "./types.ts";

export type RawAnalysis = Omit<Analysis, "score" | "criteria" | "mistakes"> & {
  criteria: { id: string; score: number; comment: string }[];
  mistakes: Omit<Analysis["mistakes"][number], "criterion">[];
};

/** Never trust the model's numbers: clamp scores, total them here, drop mistakes that do not point at a caller line. */
export function clean(raw: RawAnalysis, turns: Turn[], rubric: Rule[]): Analysis {
  const criteria = rubric.map((r) => {
    const c = raw.criteria.find((x) => x.id === r.id);
    return { ...r, score: Math.max(0, Math.min(r.max, c?.score ?? 0)), comment: c?.comment ?? "Not scored by the AI." };
  });
  const total = rubric.reduce((s, r) => s + r.max, 0);
  return {
    ...raw, criteria,
    score: total ? Math.round((100 * criteria.reduce((s, c) => s + c.score, 0)) / total) : 0,
    mistakes: raw.mistakes.flatMap((m) => {
      const rule = rubric.find((r) => r.id === m.criterion_id);
      return rule && turns[m.line]?.speaker === "caller" ? [{ ...m, criterion: rule.name }] : [];
    }),
    whatsapp: raw.lead.category === "not_interested" ? "" : raw.whatsapp,
  };
}

export function validRubric(rows: unknown): Rule[] {
  if (!Array.isArray(rows) || rows.length < 1 || rows.length > 15) throw new Error("Keep between 1 and 15 rules.");
  const seen = new Set<string>();
  return rows.map((r) => {
    const name = String(r?.name ?? "").trim().slice(0, 60), description = String(r?.description ?? "").trim().slice(0, 400), max = Number(r?.max);
    if (!name || !description) throw new Error("Every rule needs a name and a description.");
    if (!Number.isInteger(max) || max < 1 || max > 100) throw new Error(`Points for “${name}” must be a whole number from 1 to 100.`);
    const id = String(r.id || crypto.randomUUID()).slice(0, 40);
    if (seen.has(id)) throw new Error("Two rules share the same id.");
    seen.add(id);
    return { id, name, max, critical: Boolean(r.critical), description };
  });
}
