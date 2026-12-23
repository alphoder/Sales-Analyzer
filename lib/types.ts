export type LeadKind = "hot" | "warm" | "cold" | "not_interested";
export type Turn = { speaker: "caller" | "customer"; start: string; text: string };
export type Rule = { id: string; name: string; max: number; critical: boolean; description: string };
export type Mistake = { line: number; criterion_id: string; criterion: string; severity: "critical" | "minor"; problem: string; better: string };
export type Analysis = {
  model: string; score: number; summary: string; next_action: string; whatsapp: string; strengths: string[];
  lead: { category: LeadKind; reason: string };
  customer: { name: string; city: string; family: string; need: string; existing_cover: string; health: string; budget: string; callback: string; objections: string[] };
  criteria: (Rule & { score: number; comment: string })[];
  mistakes: Mistake[];
};
export type Call = {
  id: string; file: string; mime: string; caller: string; created: number; error: string | null;
  status: "queued" | "transcribing" | "analysing" | "done" | "error" | "not_connected";
  seconds: number; language: string; transcribedBy: string; turns: Turn[];
  analysis: Analysis | null; previousScore: number | null; lead: { category: LeadKind; reason: string } | null;
  stage: string; chat: { from: "caller" | "customer"; text: string; at: number }[]; draft: string; alert: string | null; optedOut: boolean;
};
export type Sample = { customer: string; caller: string; lead: LeadKind; score: number; stage: string; weak: string[] };
export type State = { calls: Call[]; rubric: Rule[]; facts: string };
export const STAGES = ["New", "Contacted", "Interested", "Quote sent", "Won", "Lost"];
export const LEADS: Record<LeadKind, string> = { hot: "Hot", warm: "Warm", cold: "Cold", not_interested: "Not interested" };
