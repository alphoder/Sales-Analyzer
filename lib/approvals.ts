import type { Change, Person, Rule, State } from "./types.ts";

type Value = Pick<Change, "facts" | "rubric">;
const KEEP = 20; // decided changes kept as history

/** An admin's change applies at once. Anyone else's waits, and replaces their earlier one of the same kind. */
export function submit(s: State, by: Person | undefined, value: Value, now: number) {
  if (!by || by.role === "caller") throw new Error("Only a manager or an admin can change this.");
  if (by.role === "admin") { Object.assign(s, value); return false; }
  const kind = value.facts !== undefined ? "facts" : "rubric";
  s.changes = [{ id: crypto.randomUUID(), by: by.name, at: now, status: "waiting" as const, ...value }, ...(s.changes ?? []).filter((c) => !(c.status === "waiting" && c.by === by.name && c[kind] !== undefined))];
  return true;
}
export function decide(s: State, by: Person | undefined, id: unknown, yes: boolean) {
  if (by?.role !== "admin") throw new Error("Only an admin can approve changes.");
  const change = s.changes?.find((c) => c.id === id && c.status === "waiting");
  if (!change) throw new Error("This change was already decided or replaced.");
  if (yes) Object.assign(s, change.facts !== undefined ? { facts: change.facts } : { rubric: change.rubric });
  change.status = yes ? "approved" : "rejected";
  let kept = 0;
  s.changes = s.changes!.filter((c) => c.status === "waiting" || kept++ < KEEP);
}

const lines = (v: { facts?: string; rubric?: Rule[] }) => (v.facts !== undefined ? v.facts.split("\n") : v.rubric!.map((r) => `${r.name}, ${r.max} points${r.critical ? ", compliance rule" : ""}: ${r.description}`)).filter((l) => l.trim());
/** What would change compared with the version in use now. */
export function diff(now: Pick<State, "facts" | "rubric">, c: Value) {
  const old = lines(c.facts !== undefined ? { facts: now.facts } : { rubric: now.rubric }), next = lines(c);
  return { removed: old.filter((l) => !next.includes(l)), added: next.filter((l) => !old.includes(l)) };
}
