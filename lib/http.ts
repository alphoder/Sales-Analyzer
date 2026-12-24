import { whoIs } from "./auth";
import { UserError } from "./gemini";
import { state, withState } from "./store";
import type { Person } from "./types";

export type Who = { real: Person; me: Person };
/** Wraps a handler: blocks requests from other websites, requires a sign-in, and turns errors into { error }. */
export function handler<C>(fn: (req: Request, ctx: C, who: Who) => Promise<Response>) {
  return open<C>(async (req, ctx) => {
    const who = whoIs(state(), req, Date.now());
    if (!who) throw new UserError("Sign in to continue.", 401);
    return fn(req, ctx, who);
  });
}
/** For the sign-in route only: the same, but anyone may call it. */
export function open<C>(fn: (req: Request, ctx: C) => Promise<Response>) {
  return async (req: Request, ctx: C) => {
    try {
      const origin = req.headers.get("origin");
      if (origin && new URL(origin).host !== req.headers.get("host")) throw new UserError("Blocked: request came from another site.", 403);
      return await withState(() => fn(req, ctx));
    } catch (e) {
      if (e instanceof UserError) return Response.json({ error: e.message }, { status: e.status });
      console.error(e);
      return Response.json({ error: "Something went wrong. Try again." }, { status: 500 });
    }
  };
}
