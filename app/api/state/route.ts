import { visibleCalls } from "@/lib/auth";
import { handler } from "@/lib/http";
import { state } from "@/lib/store";
import { serviceSentThisMonth } from "@/lib/waba";
export const dynamic = "force-dynamic";

/** Only what this person may see. Password hashes and the session key are never listed here. */
export const GET = handler(async (_req, _ctx, { real, me }) => {
  const s = state();
  return Response.json({
    me, real, people: s.people, rubric: s.rubric, facts: s.facts, calls: visibleCalls(s, me), serviceSent: serviceSentThisMonth(s.calls, Date.now()),
    changes: s.changes?.filter((c) => me.role === "admin" || (me.role === "manager" && c.by === me.name)) ?? [],
    ...(me.role === "admin" && { withPassword: Object.keys(s.auth?.pass ?? {}) }),
  }, { headers: { "Cache-Control": "no-store" } });
});
