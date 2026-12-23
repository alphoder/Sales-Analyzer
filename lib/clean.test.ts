import assert from "node:assert/strict";
import test from "node:test";
import { clean, validRubric, type RawAnalysis } from "./clean.ts";
import { DEFAULT_RUBRIC } from "./defaults.ts";

test("clean clamps scores, drops bad mistakes and blocks messages", () => {
  const rubric = [{ id: "x", name: "X", max: 10, critical: false, description: "" }, { id: "y", name: "Y", max: 30, critical: false, description: "" }];
  const m = (line: number, criterion_id = "x") => ({ line, criterion_id, severity: "minor", problem: "", better: "" });
  const raw = { criteria: [{ id: "x", score: 99, comment: "" }], lead: { category: "not_interested", reason: "" }, whatsapp: "hi",
    mistakes: [m(0), m(1), m(9), m(-1), m(0, "zzz")] } as unknown as RawAnalysis;
  const a = clean(raw, [{ speaker: "caller", start: "0:00", text: "a" }, { speaker: "customer", start: "0:01", text: "b" }], rubric);
  assert.equal(a.score, 25);
  assert.equal(a.mistakes.length, 1);
  assert.equal(a.whatsapp, "");
});

test("validRubric accepts the defaults and rejects bad rules", () => {
  assert.equal(validRubric(DEFAULT_RUBRIC).reduce((s, r) => s + r.max, 0), 100);
  for (const bad of [[], [{ name: "a", description: "b", max: 0 }], [{ name: "", description: "b", max: 5 }], [{ name: "a", description: "b", max: "x" }]])
    assert.throws(() => validRubric(bad));
});
