"use client";
import { BellRing, CheckCheck, Play, RotateCcw, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Call } from "@/lib/types";
import { categorise, GUIDE, priceOf, rupees } from "@/lib/waba";
import { nameOf, useStore } from "./shell";

// The replies are scripted. How each one is read and answered is the real AI.
const SCRIPT = ["Husband को diabetes है, उसका waiting period कितना है?", "गोमती नगर में cashless hospital मिलेगा?", "ठीक है, मुझे ये plan लेना है। आगे क्या करना है?"];
const QUICK = ["थोड़ा discount मिलेगा क्या?", "Please stop messaging me"];

export function WhatsApp({ call, wide }: { call: Call; wide?: boolean }) {
  const { post, toast, autoSend, serviceSent } = useStore();
  const [step, setStep] = useState(-1); // next scripted reply, -1 when the demo is not playing
  const [incoming, setIncoming] = useState(""), [waiting, setWaiting] = useState(false), [reply, setReply] = useState("");
  const off = call.optedOut || call.lead?.category === "not_interested";
  const last = call.chat.at(-1), playing = step >= 0;

  const act = async (action: string, body?: unknown) => {
    setWaiting(true);
    try { await post(`/api/calls/${call.id}/${action}`, body); return true; } catch (e) { toast((e as Error).message); setStep(-1); return false; } finally { setWaiting(false); }
  };
  const say = async (text: string) => { setIncoming(text); const ok = await act("reply", { text }); setIncoming(""); return ok; };

  useEffect(() => {
    if (!playing || waiting) return;
    if (off || (step >= SCRIPT.length && last?.from === "caller")) return setStep(-1);
    const t = setTimeout(async () => {
      if (!last) { if (autoSend && call.draft) await act("send", { text: call.draft, auto: true }); } // in Verify mode, wait for approval
      else if (last.from === "caller" && step < SCRIPT.length) { if (await say(SCRIPT[step])) setStep((s) => (s < 0 ? s : s + 1)); }
    }, last ? 1800 : 700);
    return () => clearTimeout(t);
  });

  const next = categorise(call.chat, Date.now()), price = priceOf(next, serviceSent), label = (c: string) => GUIDE.find((g) => g.category === c)!.name;
  const sent = call.chat.filter((m) => m.from === "caller"), spent = sent.reduce((n, m) => n + (m.cost ?? 0), 0);
  const needsYou = !off && !waiting && !!call.draft && (!autoSend || !!call.alert || !last);
  return (
    <div className={wide ? "two wa" : "stack"}>
      <Phone call={call} incoming={incoming} sending={waiting && !incoming} />
      <div className="stack">
        {call.alert && <div className="alert" style={{ margin: 0 }} role="alert"><BellRing size={16} />{call.alert}</div>}
        <div className="row">
          {playing ? <button className="btn" onClick={() => setStep(-1)}><Square size={13} />Stop</button>
            : <button className="btn primary" disabled={waiting || off || !call.draft && !last} onClick={async () => { if (!last || await act("restart")) setStep(0); }}><Play size={13} />Play demo chat</button>}
          {call.chat.length > 0 && !playing && <button className="btn" disabled={waiting} onClick={() => act("restart")}><RotateCcw size={13} />Clear chat</button>}
        </div>
        <p className="small mute">{autoSend ? "Automatic: messages go out by themselves. Prices, claims and complaints wait for you." : "Verify before sending: nothing goes out until you approve it."}</p>
        <div className="costs"><div><span className="mute small">Next message</span><b>{label(next)}, {price ? rupees(price, 4) : "free"}</b><span className="small mute">{next === "service" ? "They wrote in the last 24 hours, so this is a normal reply." : "We are writing first, so this needs an approved template."}</span></div>
          <div><span className="mute small">This chat so far</span><b>{rupees(spent, 4)}</b><span className="small mute">{sent.length} sent, customer replies are free</span></div></div>
        {off ? <p><b>Messages are off.</b> This customer {call.optedOut ? "opted out" : "is not interested"}.</p>
          : needsYou && <Approve key={call.draft} text={call.draft} first={!last} send={(text) => act("send", { text })} />}
        {last && !call.optedOut && !playing && (
          <form className="stack" style={{ borderTop: "1px solid hsl(var(--line))", paddingTop: 16, gap: 10 }} onSubmit={async (e) => { e.preventDefault(); const text = reply; setReply(""); if (!(await say(text))) setReply(text); }}>
            <label className="field">Reply as the customer<input className="in" value={reply} onChange={(e) => setReply(e.target.value)} maxLength={500} required placeholder="Type the customer's reply" /></label>
            <div className="row"><button className="btn sm" disabled={waiting}>Send as customer</button>{QUICK.map((t) => <button key={t} type="button" className="btn sm" onClick={() => setReply(t)}>{t}</button>)}</div>
          </form>)}
        <p className="small mute">Simulated phone. Nothing reaches a real number. On live WhatsApp, the first message must use a template approved by Meta.</p>
      </div>
    </div>
  );
}

function Approve({ text, first, send }: { text: string; first: boolean; send: (t: string) => Promise<boolean> }) {
  const [draft, setDraft] = useState(text), [busy, setBusy] = useState(false);
  return (
    <div className="stack" style={{ gap: 10 }}>
      <label className="field">{first ? "First message" : "Next message"}, edit before sending<textarea className="in" rows={7} maxLength={1500} value={draft} onChange={(e) => setDraft(e.target.value)} /></label>
      <div><button className="btn primary" disabled={busy || !draft.trim()} onClick={async () => { setBusy(true); if (!(await send(draft))) setBusy(false); }}>Approve and send</button></div>
    </div>
  );
}

function Phone({ call, incoming, sending }: { call: Call; incoming: string; sending: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight, behavior: "smooth" }); }, [call.chat.length, incoming, sending]);
  const time = (at: number) => new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return (
    <div className="phone" role="group" aria-label={`Simulated WhatsApp chat with ${nameOf(call)}`}>
      <div className="phone-top"><span className="avatar">{nameOf(call)[0]}</span><div><b>{nameOf(call)}</b><span>{incoming ? "AI is reading the reply…" : sending ? "sending…" : "online"}</span></div></div>
      <div className="phone-chat" ref={box} aria-live="polite">
        {!call.chat.length && !incoming && <p className="phone-note">No messages yet</p>}
        {call.chat.map((m, i) => (
          <div key={i} className={`bubble ${m.from}`}>{m.text}<span>{m.from === "caller" && m.category && <em>{m.category === "service" ? "Service" : "Marketing"} {m.cost ? rupees(m.cost, 2) : "free"}</em>}{m.from === "caller" && (m.auto ? "Sent by AI" : "Approved")} {time(m.at)}{m.from === "caller" && <CheckCheck size={13} />}</span></div>))}
        {incoming && <><div className="bubble customer">{incoming}<span>{time(Date.now())}</span></div><div className="bubble caller typing" aria-label="Writing a reply"><i /><i /><i /></div></>}
      </div>
    </div>
  );
}
