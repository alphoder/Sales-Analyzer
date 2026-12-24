import { UserError } from "./gemini";
import { withState } from "./store";

/** Wraps a handler: blocks requests from other websites and turns errors into { error }. */
export function handler<C>(fn: (req: Request, ctx: C) => Promise<Response>) {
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
