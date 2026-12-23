"use client";
import { BellRing, Circle, CircleCheck, LoaderCircle, Play, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { STAGES, type Analysis, type Call } from "@/lib/types";
import { busy, Head, LeadTag, nameOf, useStore } from "./shell";

const secs = (t: string) => t.split(":").reduce((a, b) => a * 60 + (Number(b) || 0), 0);
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
const TABS = ["Coaching", "Lead details", "WhatsApp"] as const;

export function CallView({ id }: { id: string }) {
  const { calls, post, toast } = useStore();
  const call = calls.find((c) => c.id === id);
  const audio = useRef<HTMLAudioElement>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Coaching"), [now, setNow] = useState(-1), [waiting, setWaiting] = useState("");
  if (!call) return <><Head title="Call not found" sub="It may have been removed." /><Link className="btn" href="/">Back to calls</Link></>;

  const act = async (action: string, body?: unknown) => {
    setWaiting(action);
    try { await post(`/api/calls/${id}/${action}`, body); return true; } catch (e) { toast((e as Error).message); return false; } finally { setWaiting(""); }
  };
  const playFrom = (line: number) => {
    if (audio.current) { audio.current.currentTime = secs(call.turns[line].start); audio.current.play().catch(() => toast("Could not play the recording.")); }
    const el = document.getElementById(`t${line}`), box = el?.parentElement; // scroll the transcript only, not the page
    if (el && box) box.scrollTop += el.getBoundingClientRect().top - box.getBoundingClientRect().top - 60;
  };
  const bad = new Set(call.analysis?.mistakes.map((m) => m.line));
  const transcript = (
    <div className="card"><h2>Transcript</h2>
      <audio ref={audio} controls preload="metadata" src={`/api/calls/${id}/audio`} aria-label="Call recording" onPause={() => setNow(-1)}
        onTimeUpdate={(e) => { const t = e.currentTarget; setNow(t.paused ? -1 : call.turns.findLastIndex((x) => secs(x.start) <= t.currentTime + 0.05)); }} />
      <div className="turns">{call.turns.map((t, i) => (
        <button key={i} id={`t${i}`} className={`turn ${bad.has(i) ? "bad" : ""} ${i === now ? "now" : ""}`} onClick={() => playFrom(i)} title="Play from here">
          <time>{t.start}</time><span><span className={`who ${t.speaker}`}>{t.speaker === "caller" ? "Caller" : "Customer"}{bad.has(i) && <em> · mistake</em>}</span><br />{t.text}</span></button>))}
      </div></div>
  );

  if (call.status === "error") return <><Head title="Analysis failed" sub={call.error ?? ""} /><button className="btn primary" disabled={!!waiting} onClick={() => act("retry")}>Try again</button></>;
  if (call.status === "not_connected") return <Head title="Not connected" sub="There was no real conversation, so this call was not scored." />;
  const a = call.analysis, lead = call.lead;
  if (busy(call) || !a || !lead) {
    const step = call.status === "analysing" ? 2 : 1;
    return <><Head title={nameOf(call)} sub="Analysing this call. It usually takes under a minute." />
      <div className="card" style={{ marginBottom: 20 }}><ol className="steps" style={{ marginTop: 0 }}>{["Recording received", "Detecting the language and writing the transcript", "Sorting the lead and checking the rules"].map((t, n) => (
        <li key={t} className={n < step ? "ok" : n === step ? "on" : ""}>{n < step ? <CircleCheck size={18} /> : n === step ? <LoaderCircle size={18} className="spin" /> : <Circle size={18} />}{t}</li>))}</ol></div>
      {call.turns.length > 0 && transcript}</>;
  }
  return (
    <>
      {call.alert && <div className="alert" role="alert"><BellRing size={17} />{call.alert}</div>}
      <Head title={nameOf(call)} sub={`Called by ${call.caller}. ${call.language}, ${clock(call.seconds)}.`}>
        <label className="row small mute">Stage<select className="in" style={{ width: "auto", borderRadius: 99, height: 37 }} value={call.stage} onChange={(e) => act("stage", { stage: e.target.value })}>{STAGES.map((s) => <option key={s}>{s}</option>)}</select></label>
        <button className="btn" disabled={!!waiting} onClick={() => act("rescore")}><RefreshCw size={14} />Re-score</button>
      </Head>
      <div className="card row between" style={{ marginBottom: 20, flexWrap: "nowrap", gap: 24 }}>
        <div className="stack" style={{ gap: 8 }}><div><LeadTag lead={lead.category} /></div><p>{lead.reason}</p><p className="small mute">Transcript by {call.transcribedBy}, analysis by {a.model}</p></div>
        <div className="num" style={{ whiteSpace: "nowrap" }}><span className="score">{a.score}</span><span className="mute">/100</span><div className="small mute">Call score{call.previousScore != null && `, was ${call.previousScore}`}</div></div>
      </div>
      <div className="two">{transcript}
        <div className="card">
          <div className="tabs" role="tablist">{TABS.map((t) => <button key={t} role="tab" aria-selected={t === tab} onClick={() => setTab(t)}>{t}</button>)}</div>
          {tab === "Coaching" && <Coaching call={call} a={a} play={playFrom} />}
          {tab === "Lead details" && <Details a={a} />}
          {tab === "WhatsApp" && <WhatsApp key={`${call.chat.length}${call.draft}`} call={call} waiting={waiting} act={act} />}
        </div>
      </div>
    </>
  );
}

function Coaching({ call, a, play }: { call: Call; a: Analysis; play: (n: number) => void }) {
  return (
    <>
      <h2>{a.mistakes.length ? `${a.mistakes.length} ${a.mistakes.length === 1 ? "thing" : "things"} to fix` : "No mistakes found"}</h2>
      {a.mistakes.map((m, i) => (
        <div className="item" key={i}>
          <div className="row between"><h3>{m.criterion}</h3><span className={`tag ${m.severity === "critical" ? "hot" : ""}`}>{m.severity === "critical" ? "Serious" : "Minor"}</span></div>
          <p>{m.problem}</p>
          <div className="said"><b>Said at {call.turns[m.line].start}</b>{call.turns[m.line].text}</div>
          <div className="better"><b>Better</b>{m.better}</div>
          <div><button className="btn sm" onClick={() => play(m.line)}><Play size={13} />Play this moment</button></div>
        </div>))}
      {a.strengths.length > 0 && <><h2 style={{ margin: "14px 0 8px" }}>Done well</h2><ul className="stack" style={{ gap: 8 }}>{a.strengths.map((s) => <li key={s} className="row" style={{ flexWrap: "nowrap", alignItems: "flex-start" }}><CircleCheck size={16} style={{ color: "hsl(var(--green))", flex: "none", marginTop: 3 }} />{s}</li>)}</ul></>}
      <h2 style={{ margin: "24px 0 12px" }}>Score by rule</h2>
      <div className="stack">{a.criteria.map((r) => <div key={r.id}><div className="row between"><b>{r.name}</b><span className="num">{r.score}/{r.max}</span></div><div className="bar"><i style={{ width: `${(100 * r.score) / r.max}%` }} /></div><p className="small mute">{r.comment}</p></div>)}</div>
    </>
  );
}

function Details({ a }: { a: Analysis }) {
  const u = a.customer;
  return (
    <div className="stack"><div className="better"><b>Next step</b>{a.next_action}</div><p>{a.summary}</p>
      <dl>{[["Need", u.need], ["Family", u.family], ["City", u.city], ["Existing cover", u.existing_cover], ["Health", u.health], ["Budget", u.budget], ["Callback", u.callback], ["Objections", u.objections.join("; ") || "None"]].map(([k, v]) => <div key={k} style={{ display: "contents" }}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></div>
  );
}

function WhatsApp({ call, act, waiting }: { call: Call; waiting: string; act: (a: string, b?: unknown) => Promise<boolean> }) {
  const [draft, setDraft] = useState(call.draft), [reply, setReply] = useState("");
  const off = call.optedOut || call.lead?.category === "not_interested";
  return (
    <div className="stack">
      <p className="small mute">Simulated chat. Nothing reaches a real phone. On live WhatsApp, the first message must use a template approved by Meta.</p>
      <div className="chat">{call.chat.length ? call.chat.map((m, i) => <div key={i} className={`msg ${m.from}`}>{m.text}</div>) : <span className="small mute">No messages yet</span>}</div>
      {off ? <p><b>Messages are off.</b> This customer {call.optedOut ? "opted out" : "is not interested"}.</p> : <>
        <label className="field">{call.chat.length ? "Next message" : "Suggested first message"}, edit before sending<textarea className="in" rows={7} maxLength={1500} value={draft} onChange={(e) => setDraft(e.target.value)} /></label>
        <div><button className="btn primary" disabled={!!waiting || !draft.trim()} onClick={() => act("send", { text: draft })}>Approve and send</button></div></>}
      {call.chat.length > 0 && !call.optedOut && (
        <form className="stack" style={{ borderTop: "1px solid hsl(var(--line))", paddingTop: 16, gap: 10 }} onSubmit={(e) => { e.preventDefault(); act("reply", { text: reply }); }}>
          <label className="field">Play the customer<input className="in" value={reply} onChange={(e) => setReply(e.target.value)} maxLength={500} required placeholder="Type the customer's reply" /></label>
          <div className="row"><button className="btn sm" disabled={!!waiting}>{waiting === "reply" ? "Reading reply…" : "Send as customer"}</button>
            {["मुझे ये plan लेना है, आगे क्या करना है?", "Please stop messaging me"].map((t) => <button key={t} type="button" className="btn sm" onClick={() => setReply(t)}>{t}</button>)}</div>
        </form>)}
    </div>
  );
}
