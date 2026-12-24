import { AGES, CALL_TAGS, PASS_MARK, PERSON_TAGS, RULE_PASS, FLOORS, LEADS, MOODS, OBJECTIONS, PROFESSIONS, REMARKS, STAGES, WHEN, type Analysis, type Call, type FollowUp, type LeadKind, type Mood, type Objection, type Person, type When } from "./types.ts";

/** One analysed call, flattened so every page filters, sorts and counts the same thing. */
export type Row = {
  key: string; id: string; customer: string; caller: string; floor: string; at: number; minutes: number; dials: number;
  lead: LeadKind; leadScore: number; score: number; grade: string; stage: string; remark: string; profession: string; age: string; city: string; language: string;
  when: When; whenWhy: string; opening: string; followups: FollowUp[]; objections: Objection[]; mood: Mood; weak: string[]; serious: number;
  silences: { start: number; seconds: number }[] | null; dead: number; talk: number; transfer: string; competitor: string; tags: string[]; callTags: string[];
};

export const gradeOf = (score: number) => (score >= 85 ? "A" : score >= 70 ? "B" : score >= 55 ? "C" : score >= 40 ? "D" : "E");
export const GRADES = ["A", "B", "C", "D", "E"];
export const secs = (t: string) => t.split(":").reduce((a, b) => a * 60 + (Number(b) || 0), 0);
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
export const iso = (ms: number) => new Date(ms).toLocaleDateString("en-CA"); // YYYY-MM-DD in local time
export const DAY = 86_400_000;
const sum = (n: number[]) => n.reduce((a, b) => a + b, 0);
export const share = (part: number, whole: number) => (whole ? Math.round((100 * part) / whole) : 0);

/** Percent of speaking time used by the caller, from turn start times. */
export function talkShare(call: Pick<Call, "turns" | "seconds">) {
  const time = { caller: 0, customer: 0 };
  call.turns.forEach((t, i) => { time[t.speaker] += Math.max(0, (call.turns[i + 1] ? secs(call.turns[i + 1].start) : call.seconds) - secs(t.start)); });
  return share(time.caller, time.caller + time.customer);
}
const FILLERS = /(?<![\p{L}\p{M}])(?:u+m+|u+h+|e+r+|h+m+|you know|basically|actually|i mean|मतलब|अ+म+|उ+म+|हम्म+)(?![\p{L}\p{M}])/giu;
/** Counted from the transcript, never estimated by the AI. */
export function speech(call: Pick<Call, "turns" | "seconds">) {
  const said = call.turns.filter((t) => t.speaker === "caller").map((t) => t.text).join(" \n ");
  return { talk: talkShare(call), questions: (said.match(/\?+/g) ?? []).length, fillers: (said.match(FILLERS) ?? []).length };
}
export const BANDS: Record<string, string> = { A: "Excellent", B: "Good", C: "Developing", D: "Needs work", E: "Poor" };
/** A high score cannot hide a misleading claim: any serious breach fails the call. */
export function verdict(a: Pick<Analysis, "score" | "mistakes" | "criteria">) {
  const serious = a.mistakes.filter((m) => m.severity === "critical").length, short = PASS_MARK - a.score;
  return { serious, pass: short <= 0 && !serious, rulesPassed: a.criteria.filter((c) => c.score >= c.max * RULE_PASS).length,
    text: short > 0 ? `${short} ${short === 1 ? "point" : "points"} short of a pass.` : serious ? "Scored enough, but a serious breach means it fails." : "This call passes." };
}

export const known = (s: string) => !/^(not mentioned|unknown|n\/a)?$/i.test(s.trim());
export const nameOf = (c: Call) => (c.analysis && known(c.analysis.customer.name) ? c.analysis.customer.name : c.file);

export function toRow(c: Call, people: Person[]): Row {
  const a = c.analysis!, u = a.customer, silences = c.silences;
  return {
    key: c.id, id: c.id, customer: nameOf(c), caller: c.caller, floor: people.find((p) => p.name === c.caller)?.floor ?? "", at: c.calledAt, minutes: c.seconds / 60, dials: 1,
    lead: c.lead!.category, leadScore: a.lead_score ?? 0, score: a.score, grade: gradeOf(a.score), stage: c.stage, remark: c.optedOut ? "Do not contact" : a.remark, profession: u.profession, age: u.age_group, city: u.city, language: c.language,
    when: c.optedOut ? "never" : c.alert ? "now" : a.reapproach.when, whenWhy: c.optedOut ? "The customer asked us to stop." : c.alert ?? a.reapproach.reason, opening: c.optedOut ? "" : a.reapproach.opening_line,
    followups: a.followups, objections: a.objections, mood: a.sentiment.end, weak: [...new Set(a.mistakes.map((m) => m.criterion_id))], serious: a.mistakes.filter((m) => m.severity === "critical").length,
    silences, dead: silences && c.seconds ? share(sum(silences.map((s) => s.seconds)), c.seconds) : 0, talk: talkShare(c), transfer: a.transfer.happened ? a.transfer.to || "Another person" : "", competitor: a.competitor, tags: a.person_marks.map((m) => m.tag), callTags: a.call_marks.map((m) => m.tag),
  };
}

const same = (s: string[]) => s.map((x) => [x, x] as [string, string]);
type Filter = { key: string; label: string; more?: boolean; options: [string, string][]; test: (r: Row, v: string) => boolean };
export const FILTERS: Filter[] = [
  { key: "duration", label: "Duration", options: [["0-2", "Under 2 min"], ["2-5", "2 to 5 min"], ["5-10", "5 to 10 min"], ["10-20", "10 to 20 min"], ["20-9999", "20+ min"]], test: (r, v) => { const [a, b] = v.split("-").map(Number); return r.minutes >= a && r.minutes < b; } },
  { key: "grade", label: "Grade", options: same(GRADES), test: (r, v) => r.grade === v },
  { key: "lead", label: "Temperature", options: Object.entries(LEADS), test: (r, v) => r.lead === v },
  { key: "when", label: "Re-approach", options: Object.entries(WHEN), test: (r, v) => r.when === v },
  { key: "remark", label: "Remark", options: same(REMARKS), test: (r, v) => r.remark === v },
  { key: "tag", label: "Person tag", options: same(PERSON_TAGS), test: (r, v) => r.tags.includes(v) },
  { key: "calltag", label: "Call tag", options: same(CALL_TAGS), test: (r, v) => r.callTags.includes(v) },
  { key: "stage", label: "Stage", options: same(STAGES), test: (r, v) => r.stage === v },
  { key: "profession", label: "Profession", more: true, options: same(PROFESSIONS), test: (r, v) => r.profession === v },
  { key: "age", label: "Age group", more: true, options: same(AGES), test: (r, v) => r.age === v },
  { key: "objection", label: "Objection", more: true, options: same(OBJECTIONS), test: (r, v) => r.objections.some((o) => o.type === v) },
  { key: "missed", label: "Badly handled objection", more: true, options: [["yes", "Yes"], ["no", "No"]], test: (r, v) => r.objections.some((o) => o.handled === "poorly") === (v === "yes") },
  { key: "serious", label: "Serious breach", more: true, options: [["yes", "Yes"], ["no", "No"]], test: (r, v) => r.serious > 0 === (v === "yes") },
  { key: "mood", label: "Mood at end", more: true, options: Object.entries(MOODS), test: (r, v) => r.mood === v },
  { key: "dead", label: "Dead air", more: true, options: [["0", "Under 5%"], ["5", "5 to 15%"], ["15", "Over 15%"]], test: (r, v) => (v === "0" ? r.dead < 5 : v === "5" ? r.dead >= 5 && r.dead <= 15 : r.dead > 15) },
  { key: "talk", label: "Caller talk time", more: true, options: [["low", "Under 45%"], ["ok", "45 to 65%"], ["high", "Over 65%"]], test: (r, v) => (v === "low" ? r.talk < 45 : v === "high" ? r.talk > 65 : r.talk >= 45 && r.talk <= 65) },
  { key: "transfer", label: "Transferred", more: true, options: [["yes", "Yes"], ["no", "No"]], test: (r, v) => !!r.transfer === (v === "yes") },
  { key: "rival", label: "Competitor named", more: true, options: [["yes", "Yes"], ["no", "No"]], test: (r, v) => !!r.competitor === (v === "yes") },
];
export type Filters = Record<string, string>; // plus period, from, to and floor
export const PERIODS: [string, string][] = [["today", "Today"], ["7", "Last 7 days"], ["30", "Last 30 days"], ["month", "This month"], ["last", "Last month"], ["all", "All dates"], ["custom", "Choose dates"]];
export const FLOOR_OPTIONS = same(FLOORS);

function range(f: Filters, now: number): [string, string] {
  const d = new Date(now), y = d.getFullYear(), m = d.getMonth(), today = iso(now);
  switch (f.period ?? "30") {
    case "today": return [today, today];
    case "month": return [iso(new Date(y, m, 1).getTime()), today];
    case "last": return [iso(new Date(y, m - 1, 1).getTime()), iso(new Date(y, m, 0).getTime())];
    case "all": return ["", "9999"];
    case "custom": return [f.from || "", f.to || "9999"];
    default: return [iso(new Date(y, m, d.getDate() - Number(f.period ?? 30) + 1).getTime()), today];
  }
}
/** Dates and floor only. Dials are counted on this, because the dialler knows nothing about grades or remarks. */
export function inPeriod(rows: Row[], f: Filters, now: number) {
  const [from, to] = range(f, now);
  return rows.filter((r) => { const d = iso(r.at); return d >= from && d <= to && (!f.floor || r.floor === f.floor) && (!f.caller || r.caller === f.caller); });
}
export const matching = (rows: Row[], f: Filters) => rows.filter((r) => FILTERS.every((x) => !f[x.key] || x.test(r, f[x.key])));

export function stats(rows: Row[], base: Row[] = rows) {
  const dials = sum(base.map((r) => r.dials)), objections = rows.flatMap((r) => r.objections);
  return {
    dials, connect: share(base.length, dials), calls: rows.length, score: rows.length ? Math.round(sum(rows.map((r) => r.score)) / rows.length) : 0,
    hot: rows.filter((r) => r.lead === "hot").length, won: rows.filter((r) => r.stage === "Won").length, serious: rows.filter((r) => r.serious).length,
    dead: rows.length ? Math.round(sum(rows.map((r) => r.dead)) / rows.length) : 0, handled: share(objections.filter((o) => o.handled === "well").length, objections.length),
  };
}
export type Stats = ReturnType<typeof stats>;
/** One period next to the same number of days before it. Changes are in points, so periods with fewer calls still compare fairly. */
export function compare(rows: Row[], days: string, now: number) {
  const at = (t: number) => { const r = inPeriod(rows, { period: days }, t), s = stats(r); return { ...s, minutes: Math.round(sum(r.map((x) => x.minutes))), win: share(s.won, s.calls), breach: share(s.serious, s.calls) }; };
  const s = at(now), old = at(now - Number(days) * DAY), change = (k: "score" | "win" | "breach") => (old.calls && s.calls ? s[k] - old[k] : 0);
  return { ...s, scoreChange: change("score"), winChange: change("win"), breachChange: change("breach") };
}
export type Compared = ReturnType<typeof compare>;
/** Enough calls to be fair, and either a low average or serious breaches in at least a third of them. */
export const atRisk = (s: Stats) => s.calls >= 3 && (s.score < 55 || s.serious / s.calls >= 1 / 3);

/** One bucket per day, or per week when the period is long. Empty days stay in, so gaps are visible. */
export function timeline(rows: Row[], f: Filters, now: number) {
  if (!rows.length) return [];
  const noon = (d: string) => Date.parse(`${d}T12:00:00`), [a, b] = range(f, now), first = iso(Math.min(...rows.map((r) => r.at)));
  const from = noon(a > first ? a : a && (f.period ?? "30") !== "custom" ? a : first), to = Math.min(now, b >= "9999" ? now : noon(b)), step = to - from > 62 * DAY ? 7 : 1, out: { at: number; label: string; rows: Row[] }[] = [];
  for (let at = from; iso(at) <= iso(to); at += step * DAY) {
    const end = iso(at + step * DAY), start = iso(at);
    out.push({ at, label: (step === 7 ? "Week of " : "") + new Date(at).toLocaleDateString([], { day: "numeric", month: "short" }), rows: rows.filter((r) => { const d = iso(r.at); return d >= start && d < end; }) });
  }
  return out;
}

export const team = (id: string, people: Person[]): Person[] => people.filter((p) => p.reportsTo === id).flatMap((p) => [p, ...team(p.id, people)]);

/** Values starting with = + - @ would run as formulas in Excel, so they get a leading quote. */
export function csv(rows: (string | number)[][]) {
  return "\uFEFF" + rows.map((r) => r.map((v) => { const s = typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v); return `"${s.replaceAll('"', '""')}"`; }).join(",")).join("\r\n");
}
/** A caller sees their own calls, a team lead their team's, and the head manager and admins everything. */
export function canSee(me: Person, people: Person[], caller: string) {
  if (me.role === "caller") return caller === me.name;
  return me.role === "admin" || !me.reportsTo || team(me.id, people).some((p) => p.name === caller);
}
