import { UserError } from "@/lib/gemini";
import { handler } from "@/lib/http";
import { findPractice } from "@/lib/speakcoach";
import { state } from "@/lib/store";

/** SpeakCoach matches keywords, so long rule descriptions find the wrong scenario. Keyed by name: a renamed rule falls back to its new name. */
const SEARCH: Record<string, string> = {
  "Opening": "term life insurance cold call opening",
  "Understands needs": "health top-up employee cover not enough",
  "Accurate product facts": "critical illness exclusion concern health",
  "No false promises": "compliance just tell me it is guaranteed",
  "Handles objections": "health insurance price objection",
  "Respectful, no pressure": "senior citizen health plan trust clarity",
};

/** The browser sends only a rule id. Only general wording leaves the server, with nothing from a call. */
export const GET = handler(async (req) => {
  const rule = state().rubric.find((r) => r.id === new URL(req.url).searchParams.get("rule"));
  if (!rule) throw new UserError("Rule not found.", 404);
  return Response.json(await findPractice(SEARCH[rule.name] ?? `health insurance ${rule.name}`));
});
