import { known } from "./rows.ts";
import type { Call, FollowUp, Read } from "./types.ts";

// The parts of the WhatsApp chat that need no AI: booking a call, asking for a person and opting out.
export const BOOK = "Book a call", CHANGE = "Change the time", PERSON = "Talk to a person", STOP = "Stop messages";
export const LATER = "Remind me later", POLICY = "My policy";
const EXPLORE = [POLICY, "Cover for parents", "Top-up cover", "Add a family member", "How to claim", "Cashless hospitals"];

export type Segment = "existing" | "hot" | "warm" | "cold" | "not_interested";
/** Taken from the call, not from the chat, so a customer keeps their place while the chat warms them up. */
export const segmentOf = (c: Call): Segment => (c.policy || c.analysis?.is_customer ? "existing" : c.analysis?.lead.category ?? "cold");
export const SEGMENTS: Record<Segment, { name: string; goal: string; first: string }> = {
  existing: { name: "Existing", goal: "Help with their policy first, then show one more cover that fits their family.", first: "Open with their own policy and a menu to explore." },
  hot: { name: "Hot", goal: "Close. Clear the last doubt and get them to say yes or book a call.", first: "Answer the last open question and offer the next step." },
  warm: { name: "Warm", goal: "Clear the worry that held them back, then book a call.", first: "Give a straight answer to the worry from the call." },
  cold: { name: "Cold", goal: "Earn one small reply with something useful. No selling.", first: "Send one useful point and an easy way out." },
  not_interested: { name: "Not interested", goal: "Leave them alone.", first: "No message is sent." },
};
/** The point from the call most likely to get this customer to answer. */
export function hookOf(c: Call) {
  const a = c.analysis!, s = segmentOf(c);
  const said = s === "cold" ? [a.customer.existing_cover, a.customer.need] : s === "existing" ? [a.customer.need, a.person.worries] : [a.person.worries];
  return said.find(known) ?? a.lead.reason;
}

// Price is left out on purpose: price questions wait for a person.
const TOPIC: Record<string, string> = { "Waiting period": "Waiting period", "Trust in claims": "How claims work", Coverage: "What is covered", "Family approval": "Share with family", "Existing policy": "Compare my cover" };
/** The options below the first message, chosen from the customer's type and what they worried about. */
export function openers(c: Call): string[] {
  const s = segmentOf(c);
  if (!c.analysis || s === "not_interested") return [];
  if (s === "existing") return menu(EXPLORE.filter((o) => o !== POLICY || c.policy));
  if (s === "hot") return ["I want this plan", "One more question", BOOK];
  if (s === "cold") return ["Is my cover enough?", LATER, STOP];
  return [...new Set([...c.analysis.objections.map((o) => TOPIC[o.type]).filter(Boolean), "Cashless hospitals", "Waiting period"])].slice(0, 2).concat(BOOK);
}
export const INTENTS: Record<string, string> = {
  question: "Has a question", explore: "Exploring more cover", buying_interest: "Wants to buy", pricing: "Asking about price", claim_or_complaint: "Claim or complaint", book_call: "Wants a call",
  wants_person: "Wants a person", later: "Not right now", opt_out: "Wants no messages", other: "Just talking",
};
/** WhatsApp allows 3 reply buttons of 20 characters, or one list of 10 rows of 24. */
export const isList = (options: string[]) => options.length > 3 || options.some((o) => o.length > 20);
export const BOOKED = -1; // follow-up line for something agreed in the chat, not on the call

/** The AI suggests the topics. Booking, a person and stopping are always offered, in the same place. */
export function menu(topics: string[]) {
  const fixed = [BOOK, PERSON, STOP], taken = new Set(fixed.map((f) => f.toLowerCase()));
  return [...topics.map((t) => t.trim()).filter((t) => t && t.length <= 24 && !taken.has(t.toLowerCase()) && taken.add(t.toLowerCase())).slice(0, 7), ...fixed];
}

const HOUR = 3_600_000, HOURS = [11, 16, 19];
/** Call times are India time wherever the server runs, so dates are read in UTC after adding 5:30. */
function times(from: number, days: number) {
  return Array.from({ length: days }, (_, d) => HOURS.map((h) => {
    const day = new Date(from + 5.5 * HOUR + d * 24 * HOUR), date = day.toISOString().slice(0, 10), at = Date.parse(`${date}T${h}:00:00+05:30`);
    return { at, date, hour: `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`, label: `${day.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).replace(",", "")}, ${h % 12 || 12} ${h < 12 ? "AM" : "PM"}` };
  })).flat();
}
/** The next six times, at least an hour away. */
export const slots = (now: number) => times(now, 4).filter((t) => t.at > now + HOUR).slice(0, 6);

type Step = { text: string; options: string[]; patch: Partial<Call>; read: Read };
const read = (intent: string, wants: string, move: string, next: string): Read => ({ intent, wants, move, next });
const PICK = read("book_call", "A call at a time that suits them.", "Offering the next free times.", "They pick a time.");
const withTask = (c: Call, task: string, due_date: string) => ({ ...c.analysis!, followups: [...c.analysis!.followups.filter((f) => f.line !== BOOKED || f.done), { owner: "caller", task, due_date, line: BOOKED, done: false } as FollowUp] });
const interested = (c: Call) => (["New", "Contacted"].includes(c.stage) ? "Interested" : c.stage);
export const askTime = (call: Call, now: number) => ({ text: hindi(call) ? "ज़रूर। आपके लिए कौन सा समय ठीक रहेगा?" : "Of course. Which time suits you?", options: slots(now).map((s) => s.label) });
const hindi = (c: Call) => /hindi/i.test(c.language);

/** Answers a tapped option. Returns null when the message needs the AI. */
export function tapped(call: Call, text: string, now: number): Step | null {
  const hi = hindi(call), lead = call.lead!;
  if (text === STOP) return { text: "", options: [], patch: { optedOut: true, alert: null, lead: { category: "not_interested", reason: "The customer asked us to stop messaging." } }, read: read("opt_out", "No more messages.", "Stopped all messages at once.", "Do not message them again.") };
  if (text === PERSON) return { text: hi ? `ठीक है। आपको जल्द ${call.caller} का call आएगा।` : `Sure. ${call.caller} will call you soon.`, options: [], patch: { alert: ASKED, stage: interested(call) }, read: read("wants_person", "To speak to a person.", `Asked ${call.caller} to call them.`, "Call them soon.") };
  if (text === LATER) return { text: hi ? "बिल्कुल, कोई जल्दी नहीं। हम एक महीने बाद याद दिलाएँगे।" : "Of course, no hurry. We will remind you in a month.", options: [BOOK, STOP], patch: { analysis: withTask(call, "Send a reminder, the customer asked for later on WhatsApp", new Date(now + 5.5 * HOUR + 30 * 24 * HOUR).toISOString().slice(0, 10)) }, read: read("later", "Time. They are not ready now.", "Agreed, and set a reminder for a month from now.", "Stay quiet until then.") };
  if (text === POLICY && call.policy) {
    const p = call.policy, renews = new Date(`${p.renews}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
    return { text: `${hi ? "आपकी policy" : "Your policy"}: ${p.plan}\nCover: ${p.cover}\nMembers: ${p.members}\nRenewal: ${renews}`, options: menu(EXPLORE.slice(1)), patch: {}, read: read("question", "To check their own policy.", "Showed their plan, cover, members and renewal date from our records.", "Offer cover for the people it leaves out.") };
  }
  if (text === BOOK || text === CHANGE) return { ...askTime(call, now), patch: {}, read: PICK };
  // Only times we offered count, and only while they are still ahead.
  const offered = call.chat.findLast((m) => m.from === "caller")?.options?.includes(text);
  const slot = offered && times(now, 8).find((t) => t.label === text);
  if (!slot) return null;
  if (slot.at <= now) return { ...askTime(call, now), patch: {}, read: PICK };
  return {
    text: hi ? `धन्यवाद। ${text} पर आपको ${call.caller} का call आएगा।` : `Thank you. ${call.caller} will call you on ${text}.`, options: [CHANGE, PERSON],
    patch: { stage: interested(call), lead: { category: lead.category === "hot" ? "hot" : "warm", reason: `Booked a call on WhatsApp for ${text}.` }, analysis: withTask(call, `Call at ${slot.hour}, booked by the customer on WhatsApp`, slot.date) },
    read: read("book_call", `A call on ${text}.`, "Booked the call and confirmed the time.", `${call.caller} calls on ${text}.`),
  };
}
export const ASKED = "The customer asked for a person. Call them.";

/** Moves dates written like "Fri 25 Dec" or "21 Jan 2027" by whole days, so the demo chats stay current. */
export const moveDates = (t: string, days: number, year: number) => t.replace(/\b(?:(Mon|Tue|Wed|Thu|Fri|Sat|Sun) )?(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b( \d{4})?/g, (_, week, d, m, y) =>
  new Date(Date.parse(`${d} ${m} ${y ?? year} UTC`) + days * 24 * HOUR).toLocaleDateString("en-GB", { weekday: week && "short", day: "numeric", month: "short", year: y && "numeric", timeZone: "UTC" }).replace(",", ""));

const numbers = (t: string) => (t.replace(/(\d),(?=\d)/g, "$1").match(/\d+/g) ?? []).map(Number);
/** True if a reply has a number nobody gave the AI. ponytail: digits only, so a number written in words is not caught. */
export const strayNumbers = (reply: string, ...sources: string[]) => { const known = new Set(sources.flatMap(numbers)); return numbers(reply).some((n) => !known.has(n)); };
