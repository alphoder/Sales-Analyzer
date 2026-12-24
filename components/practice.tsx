"use client";
import { ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import type { Scenario } from "@/lib/speakcoach";
import { api } from "./shell";

/** One button that opens the SpeakCoach scenario for a rule. Without a match it opens SpeakCoach itself, so the learner always has somewhere to go. */
export function Practice({ rule }: { rule: string }) {
  const [best, setBest] = useState<Scenario | null>(null);
  useEffect(() => {
    let live = true;
    setBest(null);
    api<Scenario[]>(`/api/practice?rule=${encodeURIComponent(rule)}`).then((s) => { if (live) setBest(s[0] ?? null); }, (e: Error) => console.warn("SpeakCoach:", e.message));
    return () => { live = false; };
  }, [rule]);
  return (
    <div className="stack" style={{ gap: 6, justifyItems: "start" }}>
      <a className="btn primary" href={best?.url ?? "https://speak.wisdora.com/"} target="_blank" rel="noopener noreferrer">{best ? "Start practice" : "Open SpeakCoach"}<ArrowRight size={14} /></a>
      <p className="small mute">{best?.title ?? "Choose a scenario that trains this skill."}</p></div>
  );
}
