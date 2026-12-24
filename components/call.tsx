"use client";
import { BellRing, Circle, CircleCheck, Download, LoaderCircle, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { clock, secs } from "@/lib/rows";
import { ANALYSIS_VERSION, STAGES } from "@/lib/types";
import { AiNext } from "./ai";
import { CallReport, CustomerReport } from "./report";
import { busy, Head, nameOf, Tags, useStore } from "./shell";
import { WhatsApp } from "./whatsapp";

const TABS = ["Call report", "Customer report", "WhatsApp", "Transcript"] as const;
const LABELS = { "Call report": "How it went", "Customer report": "The customer", WhatsApp: "WhatsApp", Transcript: "Words" };

export function CallView({ id }: { id: string }) {
  const { calls, post, toast } = useStore();
  const call = calls.find((c) => c.id === id);
  const audio = useRef<HTMLAudioElement>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Call report"), [now, setNow] = useState(-1), [waiting, setWaiting] = useState(false);
  useEffect(() => { // print in light colours, whatever theme is on screen
    const root = document.documentElement.classList;
    const dark = () => localStorage.theme === "dark" || (localStorage.theme === "system" && matchMedia("(prefers-color-scheme:dark)").matches);
    let shut: HTMLDetailsElement[] = []; // folded sections open for the PDF, then fold again
    const before = () => { root.remove("dark"); shut = [...document.querySelectorAll<HTMLDetailsElement>(".report details:not([open])")]; shut.forEach((d) => { d.open = true; }); };
    const after = () => { root.toggle("dark", dark()); shut.forEach((d) => { d.open = false; }); shut = []; };
    addEventListener("beforeprint", before); addEventListener("afterprint", after);
    return () => { removeEventListener("beforeprint", before); removeEventListener("afterprint", after); };
  }, []);
  if (!call) return <><Head title="Call not found" sub="It may have been removed." /><Link className="btn" href="/calls">Back to calls</Link></>;

  const act = async (action: string, body?: unknown) => {
    setWaiting(true);
    try { await post(`/api/calls/${id}/${action}`, body); } catch (e) { toast((e as Error).message); } finally { setWaiting(false); }
  };
  const play = (line: number) => {
    if (audio.current) { audio.current.currentTime = secs(call.turns[line].start); audio.current.play().catch(() => toast("Could not play the recording.")); }
  };
  const player = <audio className="noprint" ref={audio} controls preload="metadata" src={`/api/calls/${id}/audio`} aria-label="Call recording" onPause={() => setNow(-1)}
    onTimeUpdate={(e) => { const t = e.currentTarget; setNow(t.paused ? -1 : call.turns.findLastIndex((x) => secs(x.start) <= t.currentTime + 0.05)); }} />;
  const marks = [...(call.analysis?.person_marks ?? []), ...(call.analysis?.call_marks ?? [])], bad = new Set(call.analysis?.mistakes.map((m) => m.line));
  const transcript = (
    <section className="report"><h2>The conversation</h2><p className="mute small">Times count from the start of the call. Tags mark what each line shows.<span className="noprint"> Press a line to hear it.</span></p>
      <div className="lines">{call.turns.map((t, i) => <button key={i} className={`${bad.has(i) ? "bad" : ""} ${i === now ? "now" : ""}`} onClick={() => play(i)}><time>{t.start}</time><b className={t.speaker}>{t.speaker === "caller" ? call.caller : "Customer"}</b><span>{t.text}{marks.some((m) => m.line === i) && <span className="marks"><Tags tags={marks.filter((m) => m.line === i).map((m) => m.tag)} /></span>}</span></button>)}</div></section>
  );

  if (call.status === "error") return <><Head title="This call could not be checked" sub={call.error ?? ""} /><button className="btn primary" disabled={waiting} onClick={() => act("retry")}>Try again</button></>;
  if (call.status === "not_connected") return <Head title="Not connected" sub="There was no real conversation, so this call was not scored." />;
  if (busy(call) || !call.analysis || !call.lead) {
    const step = call.status === "analysing" ? 2 : 1;
    return <><Head title={nameOf(call)} sub="The AI is listening. This usually takes under a minute." />
      <div className="card" style={{ marginBottom: 20 }}><ol className="steps" style={{ marginTop: 0 }}>{["Recording received", "Writing down what was said", "Checking how it went"].map((t, n) => (
        <li key={t} className={n < step ? "ok" : n === step ? "on" : ""}>{n < step ? <CircleCheck size={18} /> : n === step ? <LoaderCircle size={18} className="spin" /> : <Circle size={18} />}{t}</li>))}</ol></div>
      {call.turns.length > 0 && <>{player}<div style={{ height: 16 }} />{transcript}</>}</>;
  }
  const old = call.analysis.version < ANALYSIS_VERSION;
  const save = () => { const t = document.title; document.title = `Call report ${nameOf(call)} ${call.caller}`; print(); document.title = t; };
  // Hidden tabs stay on the page, so the PDF always has the call report, the lead report and the transcript.
  const show = (t: (typeof TABS)[number]) => (t === tab ? "" : "tab-off");
  return (
    <>
      {call.alert && <div className="alert noprint" role="alert"><BellRing size={17} />{call.alert}</div>}
      {call.error && <div className="alert noprint" role="alert"><RefreshCw size={17} />{call.error}</div>}
      <div className="noprint"><Head title={nameOf(call)} sub={`Called by ${call.caller}. ${call.language}, ${clock(call.seconds)}.${call.previousScore != null ? ` Last score was ${call.previousScore}.` : ""}`}>
        <label className="row small mute">Where are we?<select className="in" style={{ width: "auto", borderRadius: 99, height: 37 }} value={call.stage} onChange={(e) => act("stage", { stage: e.target.value })}>{STAGES.map((s) => <option key={s}>{s}</option>)}</select></label>
        <button className={`btn ${old ? "primary" : ""}`} disabled={waiting} onClick={() => act("rescore")}><RefreshCw size={14} />{old ? "Update to the full report" : "Check again"}</button>
        <button className={`btn ${old ? "" : "primary"}`} onClick={save}><Download size={14} />Save as PDF</button>
      </Head></div>
      <div className="sticky noprint">{player}<div className="tabs" role="tablist" style={{ margin: "10px 0 0" }}>{TABS.map((t) => <button key={t} role="tab" aria-selected={t === tab} onClick={() => setTab(t)}>{LABELS[t]}</button>)}</div></div>
      <div className="taglist noprint" style={{ margin: "0 0 16px" }}><Tags tags={call.analysis.person_marks.map((m) => m.tag)} /><Tags tags={call.analysis.call_marks.map((m) => m.tag)} /></div>
      <div className={show("Call report")}><CallReport call={call} play={play} /></div>
      <div className={`page ${show("Customer report")}`}>{tab === "Customer report" && <AiNext call={id} />}<CustomerReport call={call} play={play} /></div>
      {tab === "WhatsApp" && <div className="card noprint"><WhatsApp call={call} wide /></div>}
      <div className={`page ${show("Transcript")}`}>{transcript}</div>
      <p className="mute small" style={{ textAlign: "center", marginTop: 16 }}>Written by AI from the recording. Check important points against the audio.</p>
    </>
  );
}
