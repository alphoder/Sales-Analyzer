import assert from "node:assert/strict";
import test from "node:test";
import { BOOK, isList, LATER, menu, moveDates, openers, PERSON, POLICY, slots, STOP, strayNumbers, tapped } from "./agent.ts";
import { decide, diff, submit } from "./approvals.ts";
import { cleanCoaching, cleanIntel, settle, validPeople, validRubric } from "./clean.ts";
import { DEFAULT_PEOPLE, DEFAULT_RUBRIC } from "./defaults.ts";
import { compare, csv, DAY, FILTERS, inPeriod, matching, speech, talkShare, team, timeline, verdict } from "./rows.ts";
import { sampleRows } from "./test-rows.ts";
import type { Call, Intel, State, Turn } from "./types.ts";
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
  const raw = { customer: { existing_cover: "" }, competitor: "Not mentioned", asks: [], person_marks: [], factors: [], plan: [], lead: { category: "not_interested", reason: "" }, remark: "Do not contact", whatsapp: "hi", reapproach: { when: "now", reason: "", opening_line: "x" }, signals: [{ line: 1, why: "" }, { line: 0, why: "" }],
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
  const kind = (n: number, category = "cold") => { const a = cleanIntel({ customer: { existing_cover: "" }, competitor: "", asks: [], person_marks: [], factors: ["need", "interest", "budget", "authority", "timing"].map((id) => ({ id, score: n, line: 0, reason: "" })), plan: [], lead: { category, reason: "" }, objections: [], signals: [], followups: [], reapproach: {} } as unknown as Intel, turns); return [a.lead_score, a.lead.category, a.factors[0].line]; };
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

test("WhatsApp options stay inside Meta's limits and book real times", () => {
  const now = Date.parse("2026-12-24T19:00:00Z"); // 00:30 on 25 Dec in India
  const list = menu(["Waiting period", "waiting period", "book a call", "This label is far too long for a row", ...Array.from({ length: 9 }, (_, i) => `Topic ${i}`)]), times = slots(now).map((s) => s.label);
  assert.deepEqual([list.length, new Set(list).size, list.every((o) => o.length <= 24), isList(list), isList([BOOK, PERSON])], [10, 10, true, true, false]);
  assert.deepEqual([times[0], times.length, times.every((o) => o.length <= 24)], ["Fri 25 Dec, 11 AM", 6, true]);
  const call = { caller: "Rahul", language: "Hindi", stage: "Contacted", lead: { category: "cold", reason: "" }, analysis: { followups: [] }, chat: [{ from: "caller", options: times }] } as unknown as Call;
  const booked = tapped(call, times[1], now)!;
  assert.deepEqual([booked.patch.stage, booked.patch.lead!.category, booked.patch.analysis!.followups[0].due_date], ["Interested", "warm", "2026-12-25"]);
  assert.equal(tapped({ ...call, ...booked.patch } as Call, times[2], now)!.patch.analysis!.followups.length, 1); // changing the time replaces it
  const who = (category: string, objections: string[] = [], policy?: Call["policy"]) => ({ ...call, policy, analysis: { lead: { category }, followups: [], objections: objections.map((type) => ({ type })) } }) as unknown as Call;
  const owner = who("warm", [], { plan: "P", cover: "C", members: 4, renews: "2027-01-31" });
  const sets = [who("hot"), who("warm", ["Price", "Waiting period", "Family approval"]), who("warm"), who("cold")].map(openers);
  assert.ok(sets.every((o) => o.length === 3 && !isList(o)) && isList(openers(owner)) && openers(owner).length <= 10 && !openers(who("not_interested")).length);
  assert.deepEqual([sets[1], tapped(owner, POLICY, now)!.text.endsWith("31 Jan 2027"), tapped(call, POLICY, now), tapped(call, LATER, now)!.patch.analysis!.followups[0].due_date], [["Waiting period", "Share with family", BOOK], true, null, "2027-01-24"]);
  assert.deepEqual([tapped(call, times[0], now + 13 * 3_600_000)!.patch, tapped(call, "Tue 5 Jan, 7 PM", now), tapped(call, "Waiting period", now), tapped(call, STOP, now)!.patch.optedOut], [{}, null, null, true]);
});

test("a manager's change is used only after an admin approves it", () => {
  const s = { facts: "a\nb", rubric: [], people: [], calls: [] } as State, who = (id: string) => DEFAULT_PEOPLE.find((p) => p.id === id);
  assert.equal(submit(s, who("anita"), { facts: "a\nx" }, 1), true);
  submit(s, who("anita"), { facts: "a\nc" }, 2); // replaces the first one
  assert.deepEqual([s.facts, s.changes!.length, diff(s, s.changes![0])], ["a\nb", 1, { removed: ["b"], added: ["c"] }]);
  const id = s.changes![0].id;
  for (const p of ["anita", "nobody"]) assert.throws(() => decide(s, who(p), id, true));
  assert.throws(() => submit(s, DEFAULT_PEOPLE.find((p) => p.role === "caller"), { facts: "z" }, 3));
  decide(s, who("admin"), id, true);
  assert.deepEqual([s.facts, s.changes![0].status], ["a\nc", "approved"]);
  assert.throws(() => decide(s, who("admin"), id, false));
  submit(s, who("anita"), { facts: "d" }, 4); decide(s, who("admin"), s.changes![0].id, false);
  assert.equal(s.facts, "a\nc");
  assert.equal(submit(s, who("admin"), { facts: "e" }, 5), false);
  assert.equal(s.facts, "e");
});

test("demo dates move with the calendar", () => {
  assert.equal(moveDates("Fri 25 Dec, 11 AM. Renewal: 21 Jan 2027. 40+ hospitals", 8, 2026), "Sat 2 Jan, 11 AM. Renewal: 29 Jan 2027. 40+ hospitals");
});

test("a reply with a number nobody gave the AI is caught", () => {
  const facts = "Cover Rs 10,00,000. Up to age 75.", chat = "मम्मी 68 की हैं";
  assert.equal(strayNumbers("माता जी (उम्र 66) के लिए 75 साल तक", facts, chat), true);
  assert.equal(strayNumbers("68 की उम्र में 1000000 का cover, 75 तक", facts, chat), false);
});
