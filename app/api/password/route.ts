import { checkPassword, cookie, setPassword } from "@/lib/auth";
import { UserError } from "@/lib/gemini";
import { handler } from "@/lib/http";
import { save, state } from "@/lib/store";

/** Anyone changes their own by giving the current one. An admin sets anyone else's. */
export const POST = handler(async (req, _, { real }) => {
  const { id, current, password } = await req.json().catch(() => ({})), s = state();
  const p = id === undefined ? real : s.people.find((x) => x.id === id), own = p?.id === real.id;
  if (!p || (!own && real.role !== "admin")) throw new UserError("Only an admin can set someone else's password.", 403);
  if (own && !(await checkPassword(s, p, String(current ?? "").slice(0, 200)))) throw new UserError("Your current password is not right.");
  try { await setPassword(s, p, password); } catch (e) { throw new UserError((e as Error).message); }
  await save();
  const https = (req.headers.get("x-forwarded-proto") ?? "").startsWith("https");
  return Response.json({ ok: true }, own ? { headers: { "Set-Cookie": cookie(s, p, Date.now(), https) } } : undefined);
});
