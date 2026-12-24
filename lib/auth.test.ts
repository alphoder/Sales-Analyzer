import assert from "node:assert/strict";
import test from "node:test";
import { cookie, setPassword, signIn, visibleCalls, whoIs } from "./auth.ts";
import { DEFAULT_PEOPLE } from "./defaults.ts";
import type { Call, State } from "./types.ts";

const START = "first-admin-pw", now = 1_800_000_000_000;
const make = () => ({ facts: "", rubric: [], people: structuredClone(DEFAULT_PEOPLE), calls: ["Priya", "Karan"].map((caller) => ({ id: caller, caller }) as Call) }) as State;
const ask = (set: string, as = "") => new Request("http://x/", { headers: { cookie: `other=1; ${set.split(";")[0]}`, "x-view-as": as } });
const person = (s: State, id: string) => s.people.find((p) => p.id === id)!;

test("sign-in", async () => {
  const s = make(), enter = (n: string, p: string, ip = "1", at = now) => signIn(s, n, p, ip, at);
  delete process.env.ADMIN_PASSWORD;
  await assert.rejects(enter("Demo Admin", ""), /not set up/);
  process.env.ADMIN_PASSWORD = "short";
  await assert.rejects(enter("Demo Admin", "short"), /not set up/);
  process.env.ADMIN_PASSWORD = START;
  assert.equal((await enter(" demo admin ", START)).id, "admin");
  await assert.rejects(enter("Anita Rao", START), /not right/); // only admins start with it
  await assert.rejects(enter("Nobody", START), /not right/);
  await assert.rejects(setPassword(s, person(s, "priya"), "short"));
  await setPassword(s, person(s, "priya"), "a long password");
  assert.equal((await enter("Priya", "a long password")).id, "priya");
  for (let i = 0; i < 5; i++) await assert.rejects(enter("Priya", "x", "9"), /not right/);
  await assert.rejects(enter("Priya", "a long password", "9"), /Too many/);
  assert.equal((await enter("Priya", "a long password", "9", now + 11 * 60_000)).id, "priya");
});

test("a session cannot be forged, outlive its time or a new password", async () => {
  process.env.ADMIN_PASSWORD = START;
  const s = make(), priya = person(s, "priya"), admin = person(s, "admin");
  await setPassword(s, priya, "a long password");
  const p = cookie(s, priya, now, true), a = cookie(s, admin, now, true);
  assert.match(p, /HttpOnly; SameSite=Lax; .*Secure/);
  assert.equal(whoIs(s, ask(p), now)!.me.id, "priya");
  assert.equal(whoIs(s, ask(p, "admin"), now)!.me.id, "priya"); // only admins can look as someone else
  assert.deepEqual([whoIs(s, ask(a, "anita"), now)!.me.id, whoIs(s, ask(a, "anita"), now)!.real.id], ["anita", "admin"]);
  assert.equal(whoIs(s, ask(p.replace(Buffer.from("priya").toString("base64url"), Buffer.from("admin").toString("base64url"))), now), null);
  assert.equal(whoIs(s, ask(p), now + 13 * 3_600_000), null);
  assert.equal(whoIs(s, ask(""), now), null);
  await setPassword(s, priya, "another password");
  assert.equal(whoIs(s, ask(p), now), null);
  process.env.ADMIN_PASSWORD = "a different start";
  assert.equal(whoIs(s, ask(a), now), null);
  const sees = (id: string) => visibleCalls(s, person(s, id)).map((c) => c.id);
  assert.deepEqual([sees("priya"), sees("anita"), sees("sanjay"), sees("manager"), sees("admin")], [["Priya"], ["Priya"], ["Karan"], ["Priya", "Karan"], ["Priya", "Karan"]]);
});
