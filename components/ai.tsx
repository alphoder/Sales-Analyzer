"use client";
import { ArrowRight, LoaderCircle, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { api, useStore } from "./shell";

type Advice = { headline: string; suggestions: { title: string; why: string; action: string; page: string }[] };
/** Asks the AI what to do next: about one customer when `call` is set, else about the viewer's own calls or team. */
export function AiNext({ call }: { call?: string }) {
  const { me, toast } = useStore(), [advice, setAdvice] = useState<Advice | null>(null), [busy, setBusy] = useState(false);
  const ask = async () => {
    setBusy(true);
    try { setAdvice(await api<Advice>("/api/suggest", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ call, viewer: me.id }) })); } catch (e) { toast((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <section className="ai noprint" aria-busy={busy}>
      <div className="row between"><div className="row" style={{ flexWrap: "nowrap", flex: "1 1 300px" }}><span className="tile" style={{ width: 40, height: 40, borderRadius: 12 }}><Sparkles size={19} /></span><div><b>{advice?.headline ?? "What should we do next?"}</b>{!advice && <p className="mute">{call ? "The AI reads this call and chat, and suggests how to win this customer." : "The AI reads the calls, leads and follow-ups, and suggests the best next moves."}</p>}</div></div>
        <button className="btn primary" disabled={busy} onClick={ask}>{busy ? <LoaderCircle size={15} className="spin" /> : <Sparkles size={15} />}{busy ? "Analysing…" : advice ? "Analyse again" : "AI analysis"}</button></div>
      {advice && <ol className="advice">{advice.suggestions.map((s) => <li key={s.title}><b>{s.title}</b><p className="mute">{s.why}</p><p>{s.action}</p>{!call && <Link className="browse" href={s.page}>Open <ArrowRight size={13} /></Link>}</li>)}</ol>}
    </section>
  );
}
