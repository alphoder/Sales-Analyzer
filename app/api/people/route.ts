import { validPeople } from "@/lib/clean";
import { UserError } from "@/lib/gemini";
import { handler } from "@/lib/http";
import { save, state } from "@/lib/store";

export const POST = handler(async (req, _ctx, { real }) => {
  const body = await req.json().catch(() => ({}));
  if (real.role !== "admin") throw new UserError("Only an admin can change people.");
  try { state().people = validPeople(body.people); } catch (e) { throw new UserError((e as Error).message); }
  // Someone who was removed loses their password too, and is signed out.
  const s = state(), ids = new Set(s.people.map((p) => p.id));
  if (s.auth) s.auth.pass = Object.fromEntries(Object.entries(s.auth.pass).filter(([id]) => ids.has(id)));
  await save();
  return Response.json({ ok: true });
});
