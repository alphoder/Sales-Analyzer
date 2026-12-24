import assert from "node:assert/strict";
import test from "node:test";
import { findPractice } from "./speakcoach.ts";

test("findPractice keeps the key in the header, links only to SpeakCoach, and explains failures", async () => {
  const real = globalThis.fetch, calls: [string, RequestInit][] = [];
  const answer = (status: number, body: unknown) => { globalThis.fetch = (async (u: string, i: RequestInit) => { calls.push([u, i]); return new Response(JSON.stringify(body), { status }); }) as typeof fetch; };
  delete process.env.SPEAKCOACH_API_KEY;
  await assert.rejects(findPractice("price"), /not connected/);
  process.env.SPEAKCOACH_API_KEY = "test-key";
  const s = (id: string, url: string) => ({ id, title: id, url });
  answer(200, { success: true, data: [s("good", "https://speak.wisdora.com/scenarios/module/1"), s("bad", "javascript:alert(1)"), s("fake", "https://speak.wisdora.com.evil.test/")] });
  assert.deepEqual((await findPractice("price")).map((x) => x.id), ["good"]);
  await findPractice("price");
  assert.equal(calls.length, 1, "the second ask comes from the cache");
  assert.ok(!calls[0][0].includes("test-key") && (calls[0][1].headers as Record<string, string>).Authorization === "Bearer test-key");
  answer(401, {}); await assert.rejects(findPractice("a1b"), /refused the key/);
  answer(404, {}); await assert.rejects(findPractice("a4b"), /not live/);
  answer(429, {}); await assert.rejects(findPractice("a2b"), /busy/);
  answer(200, { success: false }); await assert.rejects(findPractice("a3b"), /could not answer/);
  globalThis.fetch = real;
});
