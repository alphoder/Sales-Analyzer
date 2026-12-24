"use client";
import { BANDS, clock, gradeOf, known, nameOf, speech, verdict } from "@/lib/rows";
import { FACTORS, HOT_FROM, LEADS, MOODS, PASS_MARK, RULE_PASS, WARM_FROM, WHEN, type Call } from "@/lib/types";
import { Practice } from "./practice";
import { LeadTag, Tags, useStore } from "./shell";

const day = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString([], { day: "numeric", month: "short" });
type Props = { call: Call; play: (line: number) => void };
const stamp = ({ call, play }: Props) => function Stamp({ line }: { line: number }) { return call.turns[line] ? <button className="stamp" title="Play this moment" onClick={() => play(line)}>{call.turns[line].start}</button> : <span className="stamp none">–</span>; };

function Ring({ score, tone, label }: { score: number; tone: string; label: string }) {
  return (
    <svg viewBox="0 0 120 120" width="128" height="128" role="img" aria-label={`${label} ${score} of 100`}>
      <circle cx="60" cy="60" r="50" fill="none" strokeWidth="11" stroke="hsl(var(--line))" />
      {score > 0 && <circle cx="60" cy="60" r="50" fill="none" strokeWidth="11" strokeLinecap="round" stroke={`hsl(var(--${tone}))`} pathLength={100} strokeDasharray={`${score} 100`} transform="rotate(-90 60 60)" />}
      <text x="60" y="65" textAnchor="middle" fontSize="28" fontWeight="900" fill="currentColor">{score}</text><text x="60" y="81" textAnchor="middle" fontSize="10.5" fill="hsl(var(--mute))">of 100</text>
    </svg>
  );
}
const Top = ({ title, sub, call }: { title: string; sub: string; call: Call }) => <header><h1>{title}</h1><p><b>{sub}</b></p><p className="mute">{call.caller} with {nameOf(call)} · {call.language} · {new Date(call.calledAt).toLocaleDateString([], { day: "numeric", month: "long", year: "numeric" })}</p></header>;

/** How the caller did. */
export function CallReport({ call, play }: Props) {
  const a = call.analysis!, v = verdict(a), s = speech(call), T = stamp({ call, play });
  const tone = v.pass ? "green" : a.score >= 55 && !v.serious ? "amber" : "red";
  const total = a.criteria.reduce((n, c) => n + c.max, 0) || 1;
  const moments = [...a.mistakes].sort((x, y) => x.line - y.line), rules = [...a.criteria].sort((x, y) => x.score / x.max - y.score / y.max);
  return (
    <article className="report">
      <Top title="Call Report" sub="How you called" call={call} />
      <section className="verdict"><Ring score={a.score} tone={tone} label="Call score" />
        <div><span className={`tag fill ${tone}`}>{BANDS[gradeOf(a.score)]}</span><h2>{v.text}</h2>
          <p className="mute">Pass mark {PASS_MARK}. {v.rulesPassed} of {a.criteria.length} rules passed · {v.serious} serious {v.serious === 1 ? "mistake" : "mistakes"} · {clock(call.seconds)} call</p></div></section>
      <p>{a.story || a.summary}</p>
      {a.turning && <div className="moment"><T line={a.turning.line} /><p><b>The moment it turned:</b> {a.turning.what}</p></div>}

      {a.next_time.length > 0 && <section><h2>What to do next time</h2><ol className="next">{a.next_time.map((n) => <li key={n.action}><b>{n.action}</b><p className="mute"><T line={n.line} /> {n.why}</p></li>)}</ol></section>}
      {a.reapproach.opening_line && !call.optedOut && <div className="better"><b>Open the next call with</b>“{a.reapproach.opening_line}”</div>}

      <section><h2>What went wrong</h2><p className="mute small">In the order they happened.<span className="noprint"> Press a time to hear it.</span></p>
        {moments.length ? moments.map((m, i) => <div className="cost" key={i}><div className="moment"><T line={m.line} /><p><b>{i + 1}. {m.criterion}</b>{m.severity === "critical" && <span className="tag hot" style={{ marginLeft: 8 }}>Serious</span>}<br />{m.problem}</p></div>
          <div className="pair"><div className="said plain"><b>You said</b>“{call.turns[m.line].text}”</div><div className="better"><b>Say instead</b>“{m.better}”</div></div></div>) : <p>None found.</p>}</section>

      {a.call_marks.length > 0 && <details className="fold"><summary><h2>Highlights</h2></summary><section>{a.call_marks.map((m) => <div className="moment" key={m.tag}><T line={m.line} /><p><Tags tags={[m.tag]} /> <span className="mute">{m.note}</span></p></div>)}</section></details>}
      <details className="fold"><summary><h2>All my marks</h2></summary><section><p className="mute small">Weakest first. A rule passes at {RULE_PASS * 100}% of its points, marked by the line.</p>
        {rules.map((r) => { const ok = r.score >= r.max * RULE_PASS; return <div className="rulebar" key={r.id}><div className="row between"><b>{r.name}</b><span className={ok ? "mute" : "bad"}>{r.score}/{r.max} · {Math.round((100 * r.max) / total)}% of score</span></div>
          <div className="meter"><i style={{ width: `${(100 * r.score) / r.max}%`, background: `hsl(var(--${ok ? "green" : "red"}))` }} /><u style={{ left: `${RULE_PASS * 100}%` }} /></div><p className="mute small">{r.comment}</p></div>; })}</section></details>

      <details className="fold"><summary><h2>How you talked</h2></summary><section><p className="mute small">Measured from the transcript and the recording.</p>
        <div><div className="meter tall"><i style={{ width: `${s.talk}%` }} /><em /></div><div className="row between small"><span>You {s.talk}%</span><span className="mute">Aim for 45 to 65%</span><span>Customer {100 - s.talk}%</span></div></div>
        <div className="grid four">{([["Questions asked", s.questions], ["Filler words", s.fillers], ["Long silences", call.silences?.length ?? "Not measured"], ["Customer mood", `${MOODS[a.sentiment.start]} to ${MOODS[a.sentiment.end].toLowerCase()}`]] as const).map(([k, x]) => <div className="card stat" key={k}><span className="mute small">{k}</span><b className={typeof x === "string" ? "words" : ""}>{x}</b></div>)}</div>
        <div className={v.serious ? "said" : "better"}><b>Honesty check: {v.serious ? "failed" : "passed"}</b>{v.serious ? moments.filter((m) => m.severity === "critical").map((m) => m.problem).join(" ") : "No misleading or unsupported claims were found."}</div></section></details>

      {(a.keep || a.strengths.length > 0) && <section><h2>Keep doing</h2><p>{a.keep || a.strengths.join(" ")}</p></section>}
      {a.drill.text && <div className="card drill"><b>Try this: {a.drill.title}</b><p>{a.drill.text}</p></div>}
      {rules[0] && rules[0].score < rules[0].max && <section><h2>Practise this now</h2><p className="mute small">Your weakest skill is {rules[0].name.toLowerCase()}.</p><Practice rule={rules[0].id} /></section>}
    </article>
  );
}

/** What the customer wants, why the lead is in its category, who they are, and how to convert them. */
export function CustomerReport({ call, play }: Props) {
  const { post, toast } = useStore(), a = call.analysis!, lead = call.lead!, u = a.customer, T = stamp({ call, play });
  const moved = lead.category !== a.lead.category, tone = { hot: "red", warm: "amber", cold: "link", not_interested: "mute" }[a.lead.category];
  const weakest = [...a.factors].sort((x, y) => x.score - y.score)[0], score = a.lead_score;
  const gap = a.lead.category === "warm" ? `${HOT_FROM - score!} more points would make it hot.` : a.lead.category === "cold" ? `${WARM_FROM - score!} more points would make it warm.` : "";
  const facts = [["Need", u.need], ["Family", u.family], ["City", u.city], ["Profession", u.profession], ["Age group", u.age_group], ["Existing cover", u.existing_cover], ["Health", u.health], ["Budget", u.budget], ["Product", a.product], ["Competitor", a.competitor]].filter(([, x]) => known(x));
  const person = [["How they talk", a.person.style], ["What matters to them", a.person.priorities], ["What holds them back", a.person.worries], ["How they decide", a.person.decides], ["How to speak to them", a.person.approach]].filter(([, x]) => x);
  const stop = call.optedOut || lead.category === "not_interested";
  return (
    <article className="report">
      <Top title="Customer Report" sub="What they want, and how to win them" call={call} />
      <section className="verdict">{score != null && <Ring score={score} tone={tone} label="Lead score" />}
        <div><LeadTag lead={lead.category} /><h2>{moved ? `${LEADS[lead.category]} since the WhatsApp chat` : `${LEADS[lead.category]} lead`}</h2><p className="mute">{score != null && <>Hot from {HOT_FROM}, warm from {WARM_FROM}. {!moved && gap}</>}{moved && ` The call alone made it ${LEADS[a.lead.category].toLowerCase()}.`}</p></div></section>

      {a.asks.length > 0 && <section><h2>What they are asking for</h2>{a.asks.map((q, i) => <div className="moment" key={i}><T line={q.line} /><p><b>{q.ask}</b> <span className={`tag ${q.answered === "yes" ? "good" : q.answered === "partly" ? "warm" : "hot"}`}>{q.answered === "yes" ? "Answered" : q.answered === "partly" ? "Partly answered" : "Still open"}</span><br /><span className="mute">{q.answered === "yes" ? "" : "Tell them: "}{q.answer}</span></p></div>)}</section>}
      <section><h2>How to win them</h2>
        {stop ? <p className="said"><b>Do not contact</b>{lead.reason}</p> : <>
          <p><b>{call.alert ?? `${WHEN[a.reapproach.when]}:`}</b> {a.next_action}</p>
          {a.to_hot && <div className="better"><b>What would make them ready to buy</b>{a.to_hot}{weakest && ` The weakest point is ${FACTORS[weakest.id][0].toLowerCase()}, at ${weakest.score} of 20.`}</div>}
          {a.plan.length > 0 && <ol className="next">{a.plan.map((p) => <li key={p.step}><b>{p.step}</b> <span className="tag">{p.when}</span>{p.say && <p className="mute">“{p.say}”</p>}</li>)}</ol>}
          {a.missing.length > 0 && <div><b>Ask them</b><ul className="dots">{a.missing.map((m) => <li key={m}>{m}</li>)}</ul></div>}
          {a.avoid && <div className="said"><b>What would lose them</b>{a.avoid}</div>}</>}</section>
      <details className="fold"><summary><h2>Why this customer is {LEADS[lead.category].toLowerCase()}</h2></summary><section>
        <div className="moment">{!moved && <T line={a.lead.line ?? -1} />}<p>{lead.reason}</p></div>
        {a.factors.map((f) => <div className="rulebar" key={f.id}><div className="row between"><span><b>{FACTORS[f.id][0]}</b> <span className="mute small">{FACTORS[f.id][1]}</span></span><span className="mute">{f.score}/20</span></div>
          <div className="meter"><i style={{ width: `${f.score * 5}%` }} /></div><p className="mute small">{f.line >= 0 && <T line={f.line} />} {f.reason}</p></div>)}</section></details>
      {a.signals.length > 0 && <details className="fold"><summary><h2>Good signs</h2></summary><section>{a.signals.map((x, i) => <div className="moment" key={i}><T line={x.line} /><p>“{call.turns[x.line].text}”<br /><span className="mute">{x.why}</span></p></div>)}</section></details>}
      {a.objections.length > 0 && <section><h2>What is holding them back</h2>{a.objections.map((o, i) => <div className="moment" key={i}><T line={o.line} /><p><b>{o.type}</b> <span className={`tag ${o.handled === "well" ? "good" : o.handled === "partly" ? "warm" : "hot"}`}>{o.handled === "well" ? "Answered well" : o.handled === "partly" ? "Partly answered" : "Answered poorly"}</span><br />“{call.turns[o.line].text}”</p></div>)}</section>}

      <details className="fold"><summary><h2>Who they are</h2></summary><section><p>{a.summary}</p>
        {person.length > 0 && <dl>{person.map(([k, x]) => <div key={k} style={{ display: "contents" }}><dt>{k}</dt><dd>{x}</dd></div>)}</dl>}
        {a.person_marks.map((m) => <div className="moment" key={m.tag}><T line={m.line} /><p><b>{m.tag}</b><br /><span className="mute">{m.note}</span></p></div>)}
        <div className="grid facts">{facts.map(([k, x]) => <div key={k}><span className="mute small">{k}</span><p>{x}</p></div>)}</div></section></details>

      <section><h2>Promises to keep</h2>{a.followups.length ? a.followups.map((f, i) => <label key={i} className="row" style={{ flexWrap: "nowrap", alignItems: "flex-start" }}><input type="checkbox" checked={!!f.done} style={{ marginTop: 4 }} onChange={(e) => post(`/api/calls/${call.id}/followup`, { index: i, done: e.target.checked }).catch((x) => toast(x.message))} />
        <span>{f.task} <span className="mute">{f.owner === "caller" ? call.caller : "Customer"}, {f.due_date ? `due ${day(f.due_date)}` : "no date"}</span></span></label>) : <p className="mute">None agreed on the call.</p>}</section>
    </article>
  );
}
