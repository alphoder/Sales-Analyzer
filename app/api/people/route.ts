import { validPeople } from "@/lib/clean";
import { UserError } from "@/lib/gemini";
import { handler } from "@/lib/http";
import { save, state } from "@/lib/store";

export const POST = handler(async (req) => {
  const body = await req.json().catch(() => ({}));
  if (state().people.find((p) => p.id === body.by)?.role !== "admin") throw new UserError("Only an admin can change people.");
  try { state().people = validPeople(body.people); } catch (e) { throw new UserError((e as Error).message); }
  await save();
  return Response.json({ ok: true });
});
