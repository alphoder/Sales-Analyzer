"use client";
import { ArrowRight, AudioLines, ListChecks, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { busy, Head, LeadTable, LeadTag, nameOf, useStore } from "@/components/shell";
import { LEADS, type LeadKind } from "@/lib/types";

const CARDS: [LeadKind, string, string][] = [
  ["hot", "Hot", "Ready to buy. Call them first."],
  ["warm", "Warm", "Interested, but still has a question."],
  ["cold", "Cold", "Not interested yet. Call later."],
];
/** Monochrome call waveform: tall and busy for hot, sparse for cold. */
function Art({ lead }: { lead: LeadKind }) {
  const [amp, seed] = lead === "hot" ? [62, 1.7] : lead === "warm" ? [44, 2.6] : [22, 4.1];
  return (
    <div className="art" aria-hidden="true"><svg viewBox="0 0 360 160" preserveAspectRatio="xMidYMid slice">
      <defs><linearGradient id={lead} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#141c2c" /><stop offset="1" stopColor="#59657a" /></linearGradient></defs>
      <rect width="360" height="160" fill={`url(#${lead})`} />
      {Array.from({ length: 52 }, (_, i) => {
        const h = Math.round(4 + amp * Math.abs(Math.sin(i * seed) * Math.sin(i * 0.23 + seed)));
        return <rect key={i} x={i * 7 + 1} y={70 - h} width="3" height={h * 2} rx="1.5" fill="#fff" opacity={i % 9 < 5 ? 0.9 : 0.4} />;
      })}
    </svg></div>
  );
}

export default function Calls() {
  const { calls, rows, me } = useStore(), own = me.role === "caller";
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();
  const inCall = new Set(calls.filter((c) => c.turns.some((t) => t.text.toLowerCase().includes(query))).map((c) => c.id));
  const found = rows.filter((r) => `${r.customer} ${r.caller} ${r.stage} ${LEADS[r.lead]}`.toLowerCase().includes(query) || (r.id && inCall.has(r.id)));
  return (
    <>
      <Head title={own ? "My calls" : "Calls"} sub="Listen to a call, or see how it went.">
        {!own && <Link className="btn" href="/rules"><ListChecks size={15} />Call rules</Link>}
      </Head>
      <div className="search"><Search size={16} /><input type="search" aria-label="Search calls" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search all ${rows.length} calls. Try "diabetes", "won", "warm"…`} /></div>
      {query ? <div className="card"><LeadTable rows={found.slice(0, 50)} />{found.length > 50 && <p className="small mute" style={{ marginTop: 12 }}>Showing 50 of {found.length}. Use Customers to filter and sort.</p>}</div> : <>
        <div className="banner"><span className="tile"><AudioLines size={20} /></span><div><b>Check a new call</b><p>Add a recording. The AI listens and tells you how it went.</p></div><Link className="btn primary" href="/new">Add a call</Link></div>
        <div className="grid">{CARDS.map(([lead, title, text]) => (
          <Link key={lead} href={`/leads?lead=${lead}`} className="card pic"><Art lead={lead} /><div className="body">
            <div className="row between"><h2>{title}</h2><span className="count">{rows.filter((r) => r.lead === lead).length}</span></div>
            <p>{text}</p><span className="browse">See them <ArrowRight size={14} /></span></div></Link>))}
        </div>
        <h2 style={{ fontSize: 20, letterSpacing: "-.02em", margin: "36px 0 14px" }}>{own ? "My recordings" : "Uploaded recordings"}</h2>
        {calls.length ? <div className="grid">{calls.map((c) => (
          <Link key={c.id} href={`/calls/${c.id}`} className="card pic" style={{ padding: 20 }}>
            <div className="row between" style={{ flexWrap: "nowrap" }}><h2 style={{ overflowWrap: "anywhere" }}>{nameOf(c)}</h2>{c.status === "done" && c.lead ? <LeadTag lead={c.lead.category} /> : <span className="tag">{busy(c) ? "Processing" : c.status === "error" ? "Failed" : "Not connected"}</span>}</div>
            <p>{c.caller}, {new Date(c.created).toLocaleString([], { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}{c.analysis && `, score ${c.analysis.score}`}</p>
            <span className="browse">Open <ArrowRight size={14} /></span></Link>))}</div>
          : <p className="mute">No recordings yet. Upload one to start.</p>}
      </>}
    </>
  );
}
