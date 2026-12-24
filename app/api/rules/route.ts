import { validRubric } from "@/lib/clean";
import { UserError } from "@/lib/gemini";
import { handler } from "@/lib/http";
import { save, state } from "@/lib/store";

export const POST = handler(async (req) => {
  const body = await req.json().catch(() => ({}));
  if (body.rubric !== undefined) {
    try { state().rubric = validRubric(body.rubric); } catch (e) { throw new UserError((e as Error).message); }
  }
  if (body.facts !== undefined) {
    const facts = String(body.facts).trim().slice(0, 8000);
    if (!facts) throw new UserError("Approved facts cannot be empty.");
    state().facts = facts;
  }
  if (body.autoSend !== undefined) state().autoSend = body.autoSend === true;
  await save();
  return Response.json({ ok: true });
});
