import type { Category } from "./waba.ts";

export type LeadKind = "hot" | "warm" | "cold" | "not_interested";
export type Turn = { speaker: "caller" | "customer"; start: string; text: string };
export type Rule = { id: string; name: string; max: number; critical: boolean; description: string };
export type Mistake = { line: number; criterion_id: string; criterion: string; severity: "critical" | "minor"; problem: string; better: string };
export type When = "now" | "this_week" | "this_month" | "later" | "never";
export type FollowUp = { owner: "caller" | "customer"; task: string; due_date: string; line: number; done?: boolean };
export type Objection = { type: string; line: number; handled: "well" | "partly" | "poorly" };
export type Mood = "positive" | "neutral" | "negative";
export type Lead = { category: LeadKind; reason: string };

/** A highlight on one line of the call. The tag comes from a fixed list, so people and calls can be filtered and compared. */
export type Mark = { line: number; tag: string; note: string };
/** What the call tells us about the customer. */
export type Intel = {
  summary: string; lead: Lead & { line?: number }; next_action: string; whatsapp: string;
  customer: { name: string; city: string; family: string; need: string; existing_cover: string; health: string; budget: string; callback: string; profession: string; age_group: string };
  remark: string; product: string; competitor: string; sentiment: { start: Mood; end: Mood };
  reapproach: { when: When; reason: string; opening_line: string };
  person_marks: Mark[]; asks: { line: number; ask: string; answered: "yes" | "partly" | "no"; answer: string }[];
  factors: { id: string; score: number; line: number; reason: string }[]; lead_score: number | null; missing: string[]; to_hot: string; avoid: string;
  person: { style: string; priorities: string; worries: string; decides: string; approach: string }; plan: { step: string; when: string; say: string }[];
  is_customer?: boolean; // already has a policy with us
  objections: Objection[]; signals: { line: number; why: string }[]; followups: FollowUp[]; transfer: { happened: boolean; to: string };
};
/** What the call tells us about the caller. */
export type Coaching = {
  call_marks: Mark[]; story: string; turning: { line: number; what: string } | null; next_time: { line: number; action: string; why: string }[]; keep: string; drill: { title: string; text: string };
  score: number; strengths: string[]; criteria: (Rule & { score: number; comment: string })[]; mistakes: Mistake[];
};
export type Analysis = Intel & Coaching & { version: number; model: string };

export type Call = {
  id: string; file: string; mime: string; caller: string; created: number; calledAt: number; error: string | null;
  status: "queued" | "transcribing" | "analysing" | "done" | "error" | "not_connected";
  seconds: number; language: string; transcribedBy: string; turns: Turn[]; silences: { start: number; seconds: number }[] | null;
  analysis: Analysis | null; previousScore: number | null; lead: Lead | null;
  stage: string; chat: { from: "caller" | "customer"; text: string; at: number; auto?: boolean; category?: Category; cost?: number; options?: string[]; read?: Read }[]; draft: string; draftOptions: string[]; alert: string | null; optedOut: boolean;
  policy?: { plan: string; cover: string; members: number; renews: string }; // set for people who already bought
};
/** How the agent understood one customer message, and what it did about it. */
export type Read = { intent: string; wants: string; move: string; next: string };
export type Role = "caller" | "manager" | "admin";
export type Person = { id: string; name: string; role: Role; floor: string; reportsTo: string };
/** A manager's edit to the product facts or the scoring rules. It is used only once an admin approves it. */
export type Change = { id: string; by: string; at: number; status: "waiting" | "approved" | "rejected"; facts?: string; rubric?: Rule[] };
export type State = { calls: Call[]; rubric: Rule[]; facts: string; people: Person[]; demos?: string[]; changes?: Change[];
  /** Never sent to the browser. */
  auth?: { secret: string; pass: Record<string, string> }; tries?: Record<string, { n: number; until: number }> };

export const ANALYSIS_VERSION = 3;
export const PASS_MARK = 70;
export const RULE_PASS = 0.6; // a rule passes at 60% of its points
export const PERSON_TAGS = ["Buying for family", "Price sensitive", "Past claim or bill trouble", "Health condition", "Has other cover", "Comparing insurers", "Decides with family", "Decides alone", "Wants it soon", "Wants cashless", "Wants details in writing", "Low trust", "Ready to pay"];
export const CALL_TAGS = ["Good questions", "Clear explanation", "Good recovery", "Callback fixed", "Wrong information", "False promise", "Pressure", "Ignored a concern", "Ran down a competitor", "Did not know the answer"];
export const GOOD_TAGS = new Set(["Good questions", "Clear explanation", "Good recovery", "Callback fixed", "Wants it soon", "Ready to pay", "Decides alone"]);
/** Each is scored 0 to 20 from what the customer said. The total decides the category, so the reason is always visible. */
export const FACTORS: Record<string, [name: string, question: string]> = {
  need: ["Need", "Do they have a real gap this plan fills?"], interest: ["Interest", "Are they asking questions and engaging?"], budget: ["Budget", "Are they comfortable with the price?"],
  authority: ["Can decide", "Can they say yes themselves?"], timing: ["Timing", "Do they want it soon?"],
};
export const HOT_FROM = 75, WARM_FROM = 45;
export const STAGES = ["New", "Contacted", "Interested", "Quote sent", "Won", "Lost"];
export const LEADS: Record<LeadKind, string> = { hot: "Hot", warm: "Warm", cold: "Cold", not_interested: "Not interested" };
export const ROLES: Record<Role, string> = { caller: "Sales caller", manager: "Manager", admin: "Admin" };
export const WHEN: Record<When, string> = { now: "Now", this_week: "This week", this_month: "This month", later: "Later", never: "Do not re-approach" };
export const MOODS: Record<Mood, string> = { positive: "Positive", neutral: "Neutral", negative: "Negative" };
export const REMARKS = ["Sale closed", "Ready to buy", "Callback requested", "Needs family approval", "Price concern", "Coverage concern", "Comparing plans", "Already insured", "Documents pending", "Not interested", "Wrong person", "Do not contact"];
export const PROFESSIONS = ["Salaried", "Government", "Business owner", "Self-employed", "Homemaker", "Student", "Retired", "Not mentioned"];
export const AGES = ["18-25", "26-35", "36-45", "46-55", "56+", "Not mentioned"];
export const OBJECTIONS = ["Price", "Waiting period", "Trust in claims", "Coverage", "Family approval", "Existing policy", "Timing", "Other"];
export const FLOORS = ["Floor 1", "Floor 2", "Floor 3"];
