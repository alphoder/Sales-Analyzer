import { DAY, gradeOf, iso, type Row } from "./rows.ts";
import type { FollowUp, LeadKind, Objection, Person, When } from "./types.ts";

// Invented calls, so filters and reports have something to work on. Always labelled "Sample" on screen.
const FIRST = ["Amit", "Neha", "Rakesh", "Farah", "Suresh", "Kavita", "Pooja", "Manoj", "Shalini", "Deepak", "Asha", "Vivek", "Geeta", "Harish", "Lakshmi", "Omar", "Reena", "Sandeep", "Usha", "Yash"];
const LAST = ["Verma", "Gupta", "Yadav", "Khan", "Nair", "Joshi", "Singh", "Patel", "Das", "Mishra", "Iyer", "Reddy"];
/** How good each caller is, out of 100. */
const SKILL: Record<string, number> = {
  Rahul: 50, Priya: 84, Arjun: 68, Meera: 78, Vikram: 61, Sana: 73, Rohan: 55, Ishita: 80,
  Karan: 47, Divya: 81, Nikhil: 66, Ritu: 76, Imran: 58, Tara: 70, Gaurav: 63, Simran: 74,
  Aditya: 71, Bhavna: 64, Chetan: 52, Deepa: 83, Faisal: 69, Gauri: 60, Hemant: 75, Jaya: 57,
  Kabir: 67, Leela: 79, Mohit: 49, Nisha: 72, Pankaj: 62, Radha: 86, Sahil: 59, Trisha: 70,
  Umesh: 65, Varun: 54, Wasim: 77, Zara: 82, Ankit: 60, Bina: 68, Dev: 73, Esha: 63,
};
const WEAK = ["promises", "accuracy", "objections", "needs", "next_step", "respect", "opening"];
const CONCERNS = ["Price", "Price", "Waiting period", "Trust in claims", "Family approval", "Existing policy", "Coverage", "Timing"];
const TASKS: [FollowUp["owner"], string][] = [["caller", "Call back to discuss the quote"], ["caller", "Send the hospital list on WhatsApp"], ["caller", "Confirm the waiting period in writing"], ["customer", "Share medical reports"], ["customer", "Discuss the plan with family"], ["caller", "Send a revised premium"]];
const OPENING: Record<string, string> = {
  Price: "नमस्ते, पिछली बार आपने premium की बात की थी। क्या मैं monthly option समझा दूँ?", "Waiting period": "नमस्ते, आपके waiting period वाले सवाल का सही जवाब मेरे पास है।",
  "Trust in claims": "नमस्ते, claim कैसे assess होता है, ये मैं step by step बता देता हूँ।", "Family approval": "नमस्ते, क्या family से बात हो पाई? मैं सबके साथ call कर सकता हूँ।",
};

export function sampleRows(people: Person[], now: number): Row[] {
  let seed = 20261;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rnd() * a.length)];
  return Object.entries(SKILL).flatMap(([caller, skill]) => {
    const floor = people.find((p) => p.name === caller)?.floor ?? "";
    return Array.from({ length: 20 }, (_, i): Row => {
      const score = Math.max(12, Math.min(98, Math.round(skill + (rnd() - 0.5) * 34)));
      const luck = rnd() * 100 + (score - 60) * 0.5;
      const lead: LeadKind = luck > 78 ? "hot" : luck > 38 ? "warm" : luck > 14 ? "cold" : "not_interested";
      const at = now - Math.floor(rnd() * 58) * DAY - Math.floor(rnd() * 6) * 3_600_000;
      const objections: Objection[] = [...new Set(Array.from({ length: Math.floor(rnd() * 3) + (lead === "hot" ? 0 : 1) }, () => pick(CONCERNS)))]
        .map((type) => { const x = rnd() * 100; return { type, line: 0, handled: x < score - 12 ? "well" : x < score + 14 ? "partly" : "poorly" }; });
      const won = lead === "hot" && rnd() < 0.42, lost = !won && (lead === "not_interested" || rnd() < 0.08);
      const main = objections[0]?.type;
      const remark = won ? "Sale closed" : lead === "hot" ? "Ready to buy" : lead === "not_interested" ? pick(["Not interested", "Wrong person", "Do not contact"])
        : main === "Price" ? "Price concern" : main === "Family approval" ? "Needs family approval" : main === "Existing policy" ? "Already insured" : main === "Coverage" || main === "Waiting period" ? "Coverage concern" : pick(["Callback requested", "Comparing plans", "Documents pending"]);
      const when: When = won || lost ? (lead === "not_interested" ? "never" : "later") : lead === "hot" ? "now" : lead === "warm" ? pick(["this_week", "this_week", "this_month"] as const) : pick(["this_month", "later"] as const);
      const minutes = Math.round((1.2 + rnd() * rnd() * 27 + (lead === "hot" ? 4 : 0)) * 10) / 10, dead = Math.round(rnd() * rnd() * 26);
      const weak = WEAK.filter((_, n) => rnd() * 100 > score + (n < 2 ? 20 : 14));
      const has = (t: string) => objections.some((o) => o.type === t);
      const tags = [has("Price") && "Price sensitive", has("Family approval") && "Decides with family", has("Existing policy") && "Has other cover", has("Trust in claims") && "Low trust", has("Waiting period") && "Health condition",
        rnd() < 0.5 && "Buying for family", rnd() < 0.25 && "Wants cashless", rnd() < 0.3 && "Wants details in writing", rnd() < 0.2 && "Past claim or bill trouble", lead === "hot" && "Wants it soon", won && "Ready to pay"].filter((t) => typeof t === "string");
      const callTags = [score > 68 && rnd() < 0.7 && "Good questions", score > 74 && rnd() < 0.6 && "Clear explanation", rnd() < 0.45 && "Callback fixed", weak.includes("accuracy") && "Wrong information", weak.includes("promises") && "False promise",
        weak.includes("respect") && "Pressure", objections.some((o) => o.handled === "poorly") && "Ignored a concern"].filter((t) => typeof t === "string");
      const open = !won && !lost;
      return {
        key: `${caller}-${i}`, customer: `${pick(FIRST)} ${pick(LAST)}`, caller, floor, at, minutes, dials: 3 + Math.floor(rnd() * 6), lead, leadScore: { hot: 76, warm: 46, cold: 20, not_interested: 4 }[lead] + Math.floor(rnd() * 20), score, grade: gradeOf(score),
        stage: won ? "Won" : lost ? "Lost" : lead === "hot" ? pick(["Interested", "Quote sent"]) : lead === "warm" ? pick(["Contacted", "Interested"]) : "Contacted",
        remark, profession: pick(["Salaried", "Salaried", "Business owner", "Self-employed", "Homemaker", "Government", "Retired", "Not mentioned"]), age: pick(["26-35", "36-45", "36-45", "46-55", "56+", "18-25", "Not mentioned"]),
        city: pick(["Lucknow", "Kanpur", "Delhi", "Jaipur", "Indore", "Patna"]), language: pick(["Hindi + English", "Hindi + English", "Hindi", "English"]),
        when, whenWhy: when === "never" ? "The customer declined." : when === "now" ? "Ready to go ahead." : main ? `Still has a question about ${main.toLowerCase()}.` : "Asked for more time.", opening: when === "never" ? "" : OPENING[main ?? ""] ?? "नमस्ते, पिछली बार की बात आगे बढ़ाने के लिए call किया है।",
        followups: open ? Array.from({ length: 1 + Math.floor(rnd() * 2) }, () => { const [owner, task] = pick(TASKS); return { owner, task, due_date: rnd() < 0.85 ? iso(now + (Math.floor(rnd() * 15) - 4) * DAY) : "", line: 0, done: rnd() < 0.35 }; }) : [],
        objections, mood: luck > 60 ? "positive" : luck > 24 ? "neutral" : "negative", weak, serious: weak.filter((w) => w === "promises" || w === "accuracy").length,
        silences: null, dead, talk: Math.round(42 + rnd() * 34), transfer: rnd() < (won ? 0.35 : 0.13) ? pick(["Senior advisor", "Claims team", "Renewals team"]) : "", competitor: rnd() < 0.22 ? "Another insurer" : "", tags, callTags,
      };
    });
  });
}
