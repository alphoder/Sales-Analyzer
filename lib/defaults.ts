import type { Rule, Sample } from "./types.ts";

export const DEFAULT_RUBRIC: Rule[] = [
  { id: "opening", name: "Opening", max: 10, critical: false, description: "Greets politely, gives own name, company and reason for the call." },
  { id: "needs", name: "Understands needs", max: 15, critical: false, description: "Asks about family, ages, existing cover, health conditions and budget before pitching." },
  { id: "accuracy", name: "Accurate product facts", max: 20, critical: true, description: "States cover, waiting periods and exclusions correctly, matching the approved facts. Never says everything is covered." },
  { id: "promises", name: "No false promises", max: 20, critical: true, description: "Never guarantees claims, invents deadlines or offers, or makes unfair claims about competitors." },
  { id: "objections", name: "Handles objections", max: 15, critical: false, description: "Listens to price or coverage worries and answers them with specific, true benefits." },
  { id: "respect", name: "Respectful, no pressure", max: 10, critical: false, description: "Respects the customer's pace and their wish to consult family." },
  { id: "next_step", name: "Clear next step", max: 10, critical: false, description: "Agrees a specific callback time and exactly what will be sent." },
];

export const DEFAULT_FACTS = `Family Health Plus (demo product)
- Cover: Rs 10 lakh for the whole family, shared.
- Premium: about Rs 28,000 a year or Rs 2,400 a month for a family of four; final price after medical details.
- Pre-existing conditions such as diabetes: covered after a 2-year waiting period, and must be declared.
- New illnesses: 30-day initial waiting period. Accidents: covered from day one.
- Hospitals: 40+ cashless network hospitals in Lucknow, including Gomti Nagar.
- Claims are assessed under the policy terms. No claim is ever guaranteed.
- There is no today-only offer.`;

// Invented rows so the dashboard has something to show. Always labelled "Sample" on screen.
export const SAMPLES: Sample[] = [
  { customer: "Amit Verma", caller: "Priya", lead: "hot", score: 88, stage: "Quote sent", weak: ["objections"] },
  { customer: "Neha Gupta", caller: "Priya", lead: "warm", score: 82, stage: "Interested", weak: ["next_step"] },
  { customer: "Rakesh Yadav", caller: "Priya", lead: "hot", score: 91, stage: "Won", weak: [] },
  { customer: "Farah Khan", caller: "Arjun", lead: "warm", score: 71, stage: "Contacted", weak: ["needs", "next_step"] },
  { customer: "Suresh Nair", caller: "Arjun", lead: "cold", score: 64, stage: "Contacted", weak: ["needs", "objections"] },
  { customer: "Kavita Joshi", caller: "Arjun", lead: "hot", score: 77, stage: "Won", weak: ["objections"] },
  { customer: "Imran Ali", caller: "Rahul", lead: "cold", score: 52, stage: "Lost", weak: ["promises", "respect"] },
  { customer: "Pooja Singh", caller: "Rahul", lead: "not_interested", score: 47, stage: "Lost", weak: ["promises", "accuracy"] },
];
