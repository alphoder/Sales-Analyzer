import { CALL_TAGS, FACTORS, HOT_FROM, PERSON_TAGS, ROLES, WARM_FROM, type Coaching, type Intel, type Mark, type Mistake, type Person, type Rule, type Turn } from "./types.ts";

export type RawCoaching = Pick<Coaching, "call_marks" | "story" | "next_time" | "keep" | "drill"> & { turning: { line: number; what: string }; strengths: string[]; criteria: { id: string; score: number; comment: string }[]; mistakes: Omit<Mistake, "criterion">[] };

/** One mark per tag, only from the fixed list, only on a line that this speaker said. */
const marks = (raw: Mark[], tags: string[], turns: Turn[], speaker: Turn["speaker"]) =>
  raw.filter((m, i) => tags.includes(m.tag) && turns[m.line]?.speaker === speaker && raw.findIndex((x) => x.tag === m.tag && turns[x.line]?.speaker === speaker) === i);

/** Never trust the model's numbers: clamp scores, total them here, drop mistakes that do not point at a caller line. */
export function cleanCoaching(raw: RawCoaching, turns: Turn[], rubric: Rule[]): Coaching {
  const criteria = rubric.map((r) => {
    const c = raw.criteria.find((x) => x.id === r.id);
    return { ...r, score: Math.max(0, Math.min(r.max, c?.score ?? 0)), comment: c?.comment ?? "Not scored by the AI." };
  });
  const total = rubric.reduce((s, r) => s + r.max, 0);
  return {
    call_marks: marks(raw.call_marks, CALL_TAGS, turns, "caller"), story: raw.story, keep: raw.keep, drill: raw.drill, strengths: raw.strengths, criteria,
    turning: turns[raw.turning.line] ? raw.turning : null,
    next_time: raw.next_time.filter((n) => turns[n.line]).slice(0, 4),
    score: total ? Math.round((100 * criteria.reduce((s, c) => s + c.score, 0)) / total) : 0,
    mistakes: raw.mistakes.flatMap((m) => {
      const rule = rubric.find((r) => r.id === m.criterion_id);
      return rule && turns[m.line]?.speaker === "caller" ? [{ ...m, criterion: rule.name }] : [];
    }),
  };
}

/** The two AI passes must agree: a question or worry the caller met with a mistake was not handled well. */
export function settle(a: Pick<Coaching, "mistakes"> & Pick<Intel, "asks" | "objections">, turns: Turn[]) {
  const bad = new Set(a.mistakes.map((m) => m.line));
  const missed = (line: number) => bad.has(turns.findIndex((t, i) => i > line && t.speaker === "caller"));
  for (const q of a.asks) if (missed(q.line)) q.answered = "no";
  for (const o of a.objections) if (missed(o.line)) o.handled = "poorly";
}

/** The model sometimes adds its own notes after a short value. Keep the value. */
const short = (t: string) => (t.length > 80 ? t.split(/[(;]/)[0].trim().slice(0, 80) : t);

/** Objections and buying signals must point at something the customer said, and dates must be real dates. */
export function cleanIntel(raw: Omit<Intel, "lead_score">, turns: Turn[]): Intel {
  const said = (x: { line: number }) => turns[x.line]?.speaker === "customer";
  const no = raw.lead.category === "not_interested";
  const factors = Object.keys(FACTORS).map((id) => {
    const f = raw.factors.find((x) => x.id === id);
    return { id, score: Math.max(0, Math.min(20, f?.score ?? 0)), line: f && said(f) ? f.line : -1, reason: f?.reason ?? "Not scored by the AI." };
  });
  const lead_score = factors.reduce((n, f) => n + f.score, 0);
  const category = no ? "not_interested" : lead_score >= HOT_FROM ? "hot" : lead_score >= WARM_FROM ? "warm" : "cold";
  return {
    ...raw, customer: { ...raw.customer, existing_cover: short(raw.customer.existing_cover) }, factors, person_marks: marks(raw.person_marks, PERSON_TAGS, turns, "customer"), asks: raw.asks.filter(said), competitor: /^(not mentioned|none|n\/a)?\.?$/i.test(raw.competitor.trim()) ? "" : raw.competitor, lead_score, lead: { ...raw.lead, category }, plan: no ? [] : raw.plan.slice(0, 4), to_hot: no || category === "hot" ? "" : raw.to_hot,
    objections: raw.objections.filter(said), signals: raw.signals.filter(said),
    followups: raw.followups.filter((f) => turns[f.line]).map((f) => ({ ...f, done: false, due_date: /^\d{4}-\d{2}-\d{2}$/.test(f.due_date) && !Number.isNaN(Date.parse(f.due_date)) ? f.due_date : "" })),
    whatsapp: no ? "" : raw.whatsapp,
    reapproach: raw.remark === "Do not contact" ? { ...raw.reapproach, when: "never", opening_line: "" } : raw.reapproach,
  };
}

export function validPeople(rows: unknown): Person[] {
  if (!Array.isArray(rows) || rows.length > 300) throw new Error("Send a list of up to 300 people.");
  const names = new Set<string>(), ids = new Set<string>();
  const people = rows.map((p) => {
    const name = String(p?.name ?? "").trim().slice(0, 60), id = String(p?.id || crypto.randomUUID()).slice(0, 40);
    if (!name) throw new Error("Enter a name.");
    if (!Object.hasOwn(ROLES, p.role)) throw new Error("Choose a role.");
    // Calls are matched to callers by name, so two people cannot share one.
    if (names.has(name.toLowerCase()) || ids.has(id)) throw new Error(`${name} is already on the list.`);
    names.add(name.toLowerCase());
    ids.add(id);
    return { id, name, role: p.role as Person["role"], floor: String(p.floor ?? "").slice(0, 40), reportsTo: String(p.reportsTo ?? "").slice(0, 40) };
  });
  for (const role of ["manager", "admin"] as const)
    if (!people.some((p) => p.role === role)) throw new Error(`Keep at least one ${role}.`);
  for (const p of people) {
    // Someone whose manager left, or who became a manager's boss, moves to the top instead of vanishing from the tree.
    if (!people.some((m) => m.id === p.reportsTo && m.role === "manager")) p.reportsTo = "";
    for (let m = people.find((x) => x.id === p.reportsTo), n = 0; m; m = people.find((x) => x.id === m!.reportsTo), n++)
      if (m.id === p.id || n > people.length) throw new Error(`${p.name} cannot report to their own team.`);
  }
  return people;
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
