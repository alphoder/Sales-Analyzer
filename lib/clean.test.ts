import assert from "node:assert/strict";
import test from "node:test";
import { cleanCoaching, cleanIntel, settle, validPeople, validRubric } from "./clean.ts";
import { DEFAULT_PEOPLE, DEFAULT_RUBRIC } from "./defaults.ts";
import { compare, csv, DAY, FILTERS, inPeriod, matching, speech, talkShare, team, timeline, verdict } from "./rows.ts";
import { sampleRows } from "./samples.ts";
import type { Intel, Turn } from "./types.ts";
import { categorise, monthlyCost, priceOf } from "./waba.ts";

const turns: Turn[] = [{ speaker: "caller", start: "0:00", text: "a" }, { speaker: "customer", start: "0:06", text: "b" }];

test("cleanCoaching clamps scores and drops mistakes with no caller line", () => {
  const rubric = [{ id: "x", name: "X", max: 10, critical: false, description: "" }, { id: "y", name: "Y", max: 30, critical: false, description: "" }];
  const m = (line: number, criterion_id = "x") => ({ line, criterion_id, severity: "minor" as const, problem: "", better: "" });
  const a = cleanCoaching({ call_marks: [{ line: 1, tag: "Pressure", note: "" }, { line: 0, tag: "Pressure", note: "" }, { line: 0, tag: "Made up", note: "" }], story: "", keep: "", drill: { title: "", text: "" }, turning: { line: 7, what: "" }, next_time: [{ line: 0, action: "", why: "" }, { line: 5, action: "", why: "" }], strengths: [], criteria: [{ id: "x", score: 99, comment: "" }], mistakes: [m(0), m(1), m(9), m(-1), m(0, "zzz")] }, turns, rubric);
  assert.equal(a.score, 25);
  assert.equal(a.mistakes.length, 1);
  assert.deepEqual(a.call_marks.map((m) => [m.line, m.tag]), [[0, "Pressure"]]);
  assert.deepEqual([a.turning, a.next_time.length], [null, 1]);
});

test("cleanIntel keeps only customer evidence, real dates and allowed messages", () => {
  const f = (due_date: string, line = 0) => ({ owner: "caller", task: "Call", due_date, line });
  const raw = { competitor: "Not mentioned", asks: [], person_marks: [], factors: [], plan: [], lead: { category: "not_interested", reason: "" }, remark: "Do not contact", whatsapp: "hi", reapproach: { when: "now", reason: "", opening_line: "x" }, signals: [{ line: 1, why: "" }, { line: 0, why: "" }],
    objections: [{ type: "Price", line: 1, handled: "well" }, { type: "Price", line: 0, handled: "well" }], followups: [f("2026-12-24"), f("tomorrow"), f("2026-13-45"), f("", 99)] } as unknown as Intel;
  const a = cleanIntel(raw, turns);
  assert.deepEqual([a.objections.length, a.signals.length, a.whatsapp, a.reapproach.when], [1, 1, "", "never"]);
  assert.deepEqual(a.followups.map((x) => x.due_date), ["2026-12-24", "", ""]);
});

test("a question answered with a mistake is not answered", () => {
  const t: Turn[] = [...turns, { speaker: "caller", start: "0:08", text: "c" }, { speaker: "customer", start: "0:09", text: "d" }, { speaker: "caller", start: "0:10", text: "e" }];
  const a = { mistakes: [{ line: 2 }], asks: [{ line: 1, answered: "yes" }, { line: 3, answered: "yes" }], objections: [{ line: 1, handled: "well" }] } as unknown as Parameters<typeof settle>[0];
  settle(a, t);
  assert.deepEqual([...a.asks.map((q) => q.answered), a.objections[0].handled], ["no", "yes", "poorly"]);
});

test("the lead category follows the lead score", () => {
  const kind = (n: number, category = "cold") => { const a = cleanIntel({ competitor: "", asks: [], person_marks: [], factors: ["need", "interest", "budget", "authority", "timing"].map((id) => ({ id, score: n, line: 0, reason: "" })), plan: [], lead: { category, reason: "" }, objections: [], signals: [], followups: [], reapproach: {} } as unknown as Intel, turns); return [a.lead_score, a.lead.category, a.factors[0].line]; };
  assert.deepEqual([kind(99), kind(15), kind(14), kind(9), kind(8), kind(20, "not_interested")], [[100, "hot", -1], [75, "hot", -1], [70, "warm", -1], [45, "warm", -1], [40, "cold", -1], [100, "not_interested", -1]]);
});

test("messages are priced by Meta's rules", () => {
  const now = Date.now(), from = (hours: number) => [{ from: "customer" as const, text: "hi", at: now - hours * 3_600_000 }];
  assert.deepEqual([categorise([], now), categorise(from(23), now), categorise(from(25), now)], ["marketing", "service", "marketing"]);
  assert.deepEqual([priceOf("service", 999), priceOf("service", 1000), priceOf("marketing", 0)], [0, 0.115, 0.8631]);
  assert.equal(monthlyCost(10_000, 3, 1).total.toFixed(2), "11966.00");
});

test("talk numbers and pass rules", () => {
  const t: Turn[] = [{ speaker: "caller", start: "0:00", text: "Um, आप कैसे हैं? मतलब, basically ठीक? Summer album" }, { speaker: "customer", start: "0:05", text: "um?" }];
  const s = speech({ turns: t, seconds: 10 });
  assert.deepEqual(s, { talk: 50, questions: 2, fillers: 3 });
  const v = (score: number, severity: "critical" | "minor") => verdict({ score, criteria: [], mistakes: [{ severity } as never] }).pass;
  assert.deepEqual([v(70, "minor"), v(69, "minor"), v(95, "critical")], [true, false, false]);
});

test("filters, hierarchy and downloads", () => {
  const now = new Date(2026, 11, 23, 12).getTime(), rows = sampleRows(DEFAULT_PEOPLE, now);
  assert.equal(rows.length, 800);
  for (const f of FILTERS) {
    const parts = f.options.map(([v]) => matching(rows, { [f.key]: v }));
    assert.ok(parts.some((p) => p.length), f.key);
    if (!["objection", "tag", "calltag"].includes(f.key)) assert.equal(parts.flat().length, rows.length, `${f.key} options must cover every call once`);
  }
  assert.ok(inPeriod(rows, { period: "7" }, now).length < inPeriod(rows, { period: "30" }, now).length);
  assert.ok(inPeriod(rows, { period: "last" }, now).every((r) => new Date(r.at).getMonth() === 10));
  const days = timeline(inPeriod(rows, {}, now), {}, now);
  assert.deepEqual([days.length, days.flatMap((d) => d.rows).length], [30, inPeriod(rows, {}, now).length]);
  assert.equal(timeline(rows, { period: "all" }, now).flatMap((d) => d.rows).length, rows.length);
  assert.equal(team("manager", DEFAULT_PEOPLE).length, 45);
  assert.equal(csv([["=1+1", 'a"b', -5]]), '\uFEFF"\'=1+1","a""b","-5"');
  assert.equal(talkShare({ turns, seconds: 10 }), 60);
});

test("validRubric accepts the defaults and rejects bad rules", () => {
  assert.equal(validRubric(DEFAULT_RUBRIC).reduce((s, r) => s + r.max, 0), 100);
  for (const bad of [[], [{ name: "a", description: "b", max: 0 }], [{ name: "", description: "b", max: 5 }], [{ name: "a", description: "b", max: "x" }]])
    assert.throws(() => validRubric(bad));
});

test("validPeople keeps names unique and never loses the last manager or admin", () => {
  assert.equal(validPeople(DEFAULT_PEOPLE).length, DEFAULT_PEOPLE.length);
  const loop = DEFAULT_PEOPLE.map((p) => (p.id === "manager" ? { ...p, reportsTo: "anita" } : p));
  assert.throws(() => validPeople(loop), /own team/);
  assert.equal(validPeople(DEFAULT_PEOPLE.filter((p) => p.id !== "anita")).find((p) => p.id === "rahul")?.reportsTo, "");
  const bad = [DEFAULT_PEOPLE.filter((p) => p.role !== "admin"), DEFAULT_PEOPLE.filter((p) => p.role !== "manager"),
    [...DEFAULT_PEOPLE, { name: "rahul", role: "caller" }], [...DEFAULT_PEOPLE, { name: "Zoya", role: "owner" }], [...DEFAULT_PEOPLE, { name: " ", role: "caller" }]];
  for (const rows of bad) assert.throws(() => validPeople(rows));
});

test("compare sets one period against the one before it", () => {
  const now = Date.parse("2026-12-24T12:00:00"), row = { ...sampleRows(DEFAULT_PEOPLE, now)[0], minutes: 2, serious: 0, stage: "Won" };
  const c = compare([{ ...row, at: now - 6 * DAY, score: 80 }, { ...row, at: now - 7 * DAY, score: 60, serious: 1 }, { ...row, at: now - 14 * DAY, score: 0 }], "7", now);
  assert.deepEqual([c.calls, c.minutes, c.score, c.scoreChange, c.win, c.winChange, c.breachChange], [1, 2, 80, 20, 100, 0, -100]);
  assert.equal(compare([{ ...row, at: now }], "7", now).scoreChange, 0);
});
