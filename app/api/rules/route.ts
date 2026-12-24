import { decide, submit } from "@/lib/approvals";
import { validRubric } from "@/lib/clean";
import { UserError } from "@/lib/gemini";
import { handler } from "@/lib/http";
import { save, state } from "@/lib/store";

// ponytail: `by` is whoever the page says is using it. It becomes the signed-in user once there is a login.
export const POST = handler(async (req) => {
  const body = await req.json().catch(() => ({})), s = state(), by = s.people.find((p) => p.id === body.by);
  let waiting = false;
  try {
    if (body.decide !== undefined) decide(s, by, body.decide, body.approve === true);
    if (body.rubric !== undefined) waiting = submit(s, by, { rubric: validRubric(body.rubric) }, Date.now());
    if (body.facts !== undefined) {
      const facts = String(body.facts).trim().slice(0, 8000);
      if (!facts) throw new Error("Approved facts cannot be empty.");
      waiting = submit(s, by, { facts }, Date.now());
    }
  } catch (e) { throw new UserError((e as Error).message); }
  await save();
  return Response.json({ ok: true, waiting });
});
