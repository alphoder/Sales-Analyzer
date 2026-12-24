"use client";
import { BellRing, Bot, CheckCheck, Circle, CircleCheck, List, Play, Reply, RotateCcw, SendHorizontal, Square, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BOOK, BOOKED, hookOf, INTENTS, isList, PERSON, POLICY, segmentOf, SEGMENTS, type Segment } from "@/lib/agent";
import { verdict } from "@/lib/rows";
import type { Call } from "@/lib/types";
import { categorise, GUIDE, priceOf, rupees } from "@/lib/waba";
import { LeadTag, nameOf, useStore } from "./shell";

// What the customer does in the demo is scripted. The app and the AI answer for real.
type Line = (options: string[]) => string;
const first: Line = (o) => o[0] ?? BOOK, second: Line = (o) => o[1] ?? BOOK, book: Line = () => BOOK, hospital: Line = () => "गोमती नगर में cashless hospital मिलेगा?";
const SCRIPT: Record<Segment, Line[]> = {
  existing: [() => POLICY, () => "Cover for parents", () => "मम्मी 68 की हैं, उनका cover हो जाएगा?", book, second],
  hot: [() => "Accident पहले दिन से cover है ना?", () => "I want this plan"],
  warm: [first, hospital, book, second],
  cold: [first, hospital, book, second],
  not_interested: [],
};
const QUICK: Record<Segment, string[]> = {
  existing: ["Claim कैसे करते हैं?", "मेरा claim अटका हुआ है", "Top-up cover क्या है?"],
  hot: ["थोड़ा discount मिलेगा क्या?", "मुझे ये plan लेना है", PERSON],
  warm: ["थोड़ा discount मिलेगा क्या?", "मुझे ये plan लेना है", "अभी नहीं, बाद में"],
  cold: ["अभी नहीं, बाद में", "मेरे पास company का cover है", "Please stop messaging me"],
  not_interested: [],
};

export function WhatsApp({ call, wide }: { call: Call; wide?: boolean }) {
  const { post, toast, serviceSent } = useStore();
  const [step, setStep] = useState(-1); // next scripted reply, -1 when the demo is not playing
  const [incoming, setIncoming] = useState(""), [waiting, setWaiting] = useState(false);
  const off = call.optedOut || call.lead?.category === "not_interested";
  const last = call.chat.at(-1), playing = step >= 0, kind = segmentOf(call), script = SCRIPT[kind];

  const act = async (action: string, body?: unknown) => {
    setWaiting(true);
    try { await post(`/api/calls/${call.id}/${action}`, body); return true; } catch (e) { toast((e as Error).message); setStep(-1); return false; } finally { setWaiting(false); }
  };
  const open = () => act("send", { text: call.draft, auto: true });
  const say = async (text: string) => { setIncoming(text); const ok = await act("reply", { text }); setIncoming(""); return ok; };

  useEffect(() => {
    if (!playing || waiting) return;
    if (off || (step >= script.length && last?.from === "caller") || (last?.from === "customer" && !call.draft)) return setStep(-1);
    const t = setTimeout(async () => {
      if (!last) await open();
      else if (last.from === "caller" && step < script.length) { if (await say(script[step](last.options ?? []))) setStep((s) => (s < 0 ? s : s + 1)); }
    }, last ? 1800 : 700);
    return () => clearTimeout(t);
  });

  const next = categorise(call.chat, Date.now()), price = priceOf(next, serviceSent), label = (c: string) => GUIDE.find((g) => g.category === c)!.name;
  const sent = call.chat.filter((m) => m.from === "caller"), spent = sent.reduce((n, m) => n + (m.cost ?? 0), 0);
  // The agent answers by itself. A customer message still waiting is a price, a claim, a complaint, or one the AI could not answer.
  const needsYou = !off && !waiting && last?.from === "customer";
  return (
    <div className={wide ? "two wa" : "stack"}>
      <Phone call={call} incoming={incoming} sending={waiting && !incoming} say={last && !call.optedOut && !playing && !waiting ? say : undefined} />
      <div className="stack">
        <Agent call={call} kind={kind} incoming={incoming} needsYou={needsYou} />
        {call.alert && <div className="alert" style={{ margin: 0 }} role="alert"><BellRing size={16} />{call.alert}</div>}
        {off ? <p><b>Messages are off.</b> This customer {call.optedOut ? "opted out" : "is not interested"}.</p>
          : needsYou && <Approve key={call.draft + call.chat.length} text={call.draft} options={call.draftOptions} send={(text) => act("send", { text })} />}
        <div className="row">
          {playing ? <button className="btn" onClick={() => setStep(-1)}><Square size={13} />Stop</button>
            : <>{!last && <button className="btn primary" disabled={waiting || off || !call.draft} onClick={open}><SendHorizontal size={13} />Send first message</button>}<button className={`btn ${last ? "primary" : ""}`} disabled={waiting || off || !call.draft && !last} onClick={async () => { if (!last || await act("restart")) setStep(0); }}><Play size={13} />Play demo chat</button></>}
          {call.chat.length > 0 && !playing && <button className="btn" disabled={waiting} onClick={() => act("restart")}><RotateCcw size={13} />Clear chat</button>}
        </div>
        <div className="costs"><div><span className="mute small">Next message</span><b>{label(next)}, {price ? rupees(price, 4) : "free"}</b><span className="small mute">{next === "service" ? "They wrote in the last 24 hours, so this is a normal reply." : "We are writing first, so this needs an approved template."}</span></div>
          <div><span className="mute small">This chat so far</span><b>{rupees(spent, 4)}</b><span className="small mute">{sent.length} sent, customer replies are free</span></div></div>
        {last && !call.optedOut && !playing && <div className="stack" style={{ borderTop: "1px solid hsl(var(--line))", paddingTop: 16, gap: 10 }}>
          <p>You are the customer on the phone. Tap an option or type a message. You can also try:</p>
          <div className="row">{QUICK[kind].map((t) => <button key={t} className="btn sm" disabled={waiting} onClick={() => say(t)}>{t}</button>)}</div></div>}
        <p className="small mute">Simulated phone. Nothing reaches a real number. On live WhatsApp, the first message must use a template approved by Meta.</p>
      </div>
    </div>
  );
}

/** What the agent is trying to do with this customer, and how it read the latest message. */
function Agent({ call, kind, incoming, needsYou }: { call: Call; kind: Segment; incoming: string; needsYou: boolean }) {
  const reads = call.chat.flatMap((m) => m.read ?? []), was = call.analysis!.lead.category, now = call.lead!.category, customer = call.chat.findLast((m) => m.from === "customer");
  const v = verdict(call.analysis!), wrong = call.analysis!.mistakes.find((m) => m.severity === "critical") ?? call.analysis!.mistakes[0], booked = call.analysis!.followups.find((f) => f.line === BOOKED);
  const result = call.optedOut ? "Messages stopped" : call.stage === "Won" ? "Won" : booked ? (reads.at(-1)?.intent === "later" ? "Reminder set" : "Call booked") : reads.some((r) => r.intent === "buying_interest") ? "Ready to buy" : needsYou ? "With a person" : "";
  const steps: [string, boolean][] = [["Call analysed", true], ["First message", !!call.chat.length], ["Customer replied", !!customer || !!incoming], [result || "Result", !!result]];
  const read = incoming ? undefined : customer?.read, plan = SEGMENTS[kind], avoid = call.analysis!.avoid;
  const live: [string, string][] = read ? [["They want", read.wants], [needsYou ? "Reply waiting" : "We did", read.move], ["Next step", read.next]]
    : incoming ? [["We are", "Reading the message, then choosing the reply and the options."]]
    : customer ? [["We are", "Waiting for a person. The AI could not read this message."]]
    : [[call.chat.length ? "We did" : "First move", plan.first], ["Next step", call.chat.length ? "Wait for them to tap an option or type." : "Send the first message."]];
  return (
    <section className="agent" aria-label="What the AI is doing" aria-live="polite">
      <div className="row between"><b className="row"><Bot size={18} />What the AI is doing</b>{kind !== "existing" && now !== was && <span className="row small"><LeadTag lead={was} />to<LeadTag lead={now} /></span>}</div>
      <ol className="flow" aria-label="Progress">{steps.map(([t, ok]) => <li key={t} className={ok ? "ok" : ""}>{ok ? <CircleCheck size={15} /> : <Circle size={15} />}{t}</li>)}</ol>
      <div className="intent"><span className="small mute">Customer&apos;s intent</span><b>{incoming ? "Reading…" : read ? INTENTS[read.intent] ?? "Just talking" : customer ? "Not read yet" : call.chat.length ? "Waiting for their reply" : "Not contacted yet"}</b></div>
      <dl>{live.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {reads.length > 1 && <ol className="journey" aria-label="Intent so far">{reads.map((r, i) => <li key={i} className={`tag ${i === reads.length - 1 ? "on" : ""}`}>{INTENTS[r.intent] ?? "Just talking"}</li>)}</ol>}
      <dl className="plan"><div><dt>The call</dt><dd>{v.pass ? "Good call" : "Bad call"}, {call.analysis!.score} of 100.{!v.pass && wrong && ` To put right: ${wrong.problem}`}</dd></div><div><dt>Our goal</dt><dd>{plan.goal}</dd></div><div><dt>Hook from call</dt><dd>{hookOf(call)}</dd></div>{avoid && <div><dt>Avoid</dt><dd>{avoid}</dd></div>}</dl>
    </section>
  );
}

function Approve({ text, options, send }: { text: string; options: string[]; send: (t: string) => Promise<boolean> }) {
  const [draft, setDraft] = useState(text), [busy, setBusy] = useState(false);
  return (
    <div className="stack" style={{ gap: 10 }}>
      <label className="field">Your reply, edit before sending<textarea className="in" rows={7} maxLength={1500} value={draft} onChange={(e) => setDraft(e.target.value)} /></label>
      {options.length > 0 && <p className="small mute">The customer can tap: {options.join(" · ")}</p>}
      <div><button className="btn primary" disabled={busy || !draft.trim()} onClick={async () => { setBusy(true); if (!(await send(draft))) setBusy(false); }}>Send reply</button></div>
    </div>
  );
}

/** `say` is missing when the customer cannot answer right now. */
function Phone({ call, incoming, sending, say }: { call: Call; incoming: string; sending: boolean; say?: (text: string) => Promise<boolean> }) {
  const box = useRef<HTMLDivElement>(null), [open, setOpen] = useState(false), [typed, setTyped] = useState("");
  const last = call.chat.at(-1), options = (!incoming && last?.from === "caller" && last.options) || [], many = isList(options);
  const tap = (o: string) => { setOpen(false); say?.(o); };
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight, behavior: "smooth" }); }, [call.chat.length, incoming, sending]);
  const time = (at: number) => new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return (
    <div className="phone" role="group" aria-label={`Simulated WhatsApp chat with ${nameOf(call)}`}>
      <div className="phone-top"><span className="avatar">{nameOf(call)[0]}</span><div><b>{nameOf(call)}</b><span>{incoming ? "AI is reading the reply…" : sending ? "sending…" : "online"}</span></div></div>
      <div className="phone-chat" ref={box} aria-live="polite">
        {!call.chat.length && !incoming && <p className="phone-note">No messages yet</p>}
        {call.chat.map((m, i) => (
          <div key={i} className={`bubble ${m.from}`}>{m.text}<span>{m.from === "caller" && m.category && <em>{m.category === "service" ? "Service" : "Marketing"} {m.cost ? rupees(m.cost, 2) : "free"}</em>}{m.from === "caller" && (m.auto ? "Sent by AI" : "Approved")} {time(m.at)}{m.from === "caller" && <CheckCheck size={13} />}</span></div>))}
        {options.length > 0 && <div className="taps" role="group" aria-label="Options the customer can tap">{many ? <button disabled={!say} aria-expanded={open} onClick={() => setOpen(true)}><List size={14} />Choose an option</button> : options.map((o) => <button key={o} disabled={!say} onClick={() => tap(o)}><Reply size={14} />{o}</button>)}</div>}
        {incoming && <><div className="bubble customer">{incoming}<span>{time(Date.now())}</span></div><div className="bubble caller typing" aria-label="Writing a reply"><i /><i /><i /></div></>}
      </div>
      {open && many && say && <div className="sheet" role="dialog" aria-label="Choose an option" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}><div><b>Choose an option</b><button autoFocus aria-label="Close" onClick={() => setOpen(false)}><X size={16} /></button></div>{options.map((o) => <button key={o} onClick={() => tap(o)}>{o}<i /></button>)}</div>}
      <form className="typebar" onSubmit={async (e) => { e.preventDefault(); const text = typed.trim(); if (!text || !say) return; setOpen(false); setTyped(""); if (!(await say(text))) setTyped(text); }}>
        <input aria-label="Type as the customer" placeholder="Type a message" maxLength={500} value={typed} disabled={!call.chat.length || call.optedOut} onChange={(e) => setTyped(e.target.value)} /><button aria-label="Send" disabled={!say || !typed.trim()}><SendHorizontal size={16} /></button></form>
    </div>
  );
}
