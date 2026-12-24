import { cookie, signIn } from "@/lib/auth";
import { UserError } from "@/lib/gemini";
import { open } from "@/lib/http";
import { save, state } from "@/lib/store";

const secure = (req: Request) => (req.headers.get("x-forwarded-proto") ?? new URL(req.url).protocol).startsWith("https");
const reply = (value: string) => Response.json({ ok: true }, { headers: { "Set-Cookie": value, "Cache-Control": "no-store" } });

export const POST = open(async (req) => {
  const { name, password } = await req.json().catch(() => ({})), s = state(), now = Date.now();
  const address = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
  try {
    return reply(cookie(s, await signIn(s, name, password, address, now), now, secure(req)));
  } catch (e) { throw new UserError((e as Error).message, 401); } finally { await save(); }
});
export const DELETE = open(async (req) => reply(cookie(state(), null, Date.now(), secure(req))));
