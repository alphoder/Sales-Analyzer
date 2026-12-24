import assert from "node:assert/strict";
import test from "node:test";
import { close, dropAudio, getAudio, open, putAudio, write } from "./db.ts";
import type { Call, State } from "./types.ts";

// Runs only against a throwaway database: TEST_DATABASE_URL=postgres://localhost/scratch npm test
const url = process.env.TEST_DATABASE_URL;
test("two servers share one database without undoing each other", { skip: !url }, async () => {
  process.env.DATABASE_URL = url;
  const call = (id: string, created: number) => ({ id, created, stage: "New", draft: "a", status: "done" }) as Call;
  const seed = () => ({ calls: [call("x", 1), call("y", 2)], rubric: [], facts: "f", people: [] }) as State, get = () => open(seed, () => {});
  const [a, b] = await Promise.all([get(), get()]); // both find it empty
  assert.deepEqual([a.state.calls.map((c) => c.id), b.state.calls.length], [["y", "x"], 2]);
  a.state.calls[1].stage = "Won"; b.state.calls[1].draft = "b"; b.state.facts = "it's \"new\" हिन्दी";
  await write(a); await write(b);
  let c = await get();
  assert.deepEqual([c.state.calls[1].stage, c.state.calls[1].draft, c.state.facts], ["Won", "b", "it's \"new\" हिन्दी"]);
  c.state.calls.pop(); await write(c);
  a.state.calls[1].stage = "Lost"; await write(a); // late write to a deleted call
  b.state.calls.unshift({ ...call("z", 3), status: "analysing" }); await write(b);
  c = await get();
  assert.deepEqual(c.state.calls.map((x) => [x.id, x.status]), [["z", "analysing"], ["y", "done"]]);
  assert.equal(await getAudio("none"), undefined);
  await putAudio("z", new Uint8Array([0, 255, 7]));
  assert.deepEqual([...(await getAudio("z"))!], [0, 255, 7]);
  await dropAudio("z");
  assert.equal(await getAudio("z"), undefined);
  await close();
});
