import type { Call } from "./types.ts";

export type Category = "marketing" | "utility" | "authentication" | "service";
/** Rs per delivered message to India, before GST. Source: Meta's INR rate card, effective 1 October 2026. Meta can change it each quarter. */
export const RATES: Record<Category, number> = { marketing: 0.8631, utility: 0.115, authentication: 0.115, service: 0.115 };
export const RATES_FROM = "1 October 2026";
export const FREE_SERVICE = 1000; // service messages per business number per calendar month
export const WINDOW_MS = 24 * 60 * 60 * 1000;

export const GUIDE: { category: Category; name: string; when: string; example: string }[] = [
  { category: "marketing", name: "Marketing", when: "We message first, and it sells or promotes anything. Mixed or unclear messages count here too.", example: "Plan details and premium after a sales call" },
  { category: "utility", name: "Utility", when: "We message first with something the customer asked for or needs, with no promotion in it.", example: "“Your callback is booked for 6 PM tomorrow”" },
  { category: "authentication", name: "Authentication", when: "A one-time password, using Meta's OTP template.", example: "“Your code is 4821”" },
  { category: "service", name: "Service", when: "Any normal reply within 24 hours of the customer's last message. No template needed.", example: "Answering a question about the waiting period" },
];

/** Inside 24 hours of the customer's last message it is a service reply. Outside, it needs a template, and our follow-ups sell, so Meta treats them as marketing. */
export function categorise(chat: Call["chat"], now: number): Category {
  const last = chat.findLast((m) => m.from === "customer");
  return last && now - last.at < WINDOW_MS ? "service" : "marketing";
}

/** What Meta charges for the next message, given how many service messages this number has sent this month. */
export const priceOf = (category: Category, serviceSent: number) => (category === "service" && serviceSent < FREE_SERVICE ? 0 : RATES[category]);

export function serviceSentThisMonth(calls: Call[], now: number) {
  const d = new Date(now), start = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  return calls.flatMap((c) => c.chat).filter((m) => m.category === "service" && m.at >= start).length;
}

export function monthlyCost(customers: number, replies: number, numbers: number) {
  const service = customers * replies, billed = Math.max(0, service - FREE_SERVICE * numbers);
  const marketing = customers * RATES.marketing, serviceCost = billed * RATES.service;
  return { service, billed, marketing, serviceCost, total: marketing + serviceCost };
}
export const rupees = (n: number, digits = 2) => "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits });
