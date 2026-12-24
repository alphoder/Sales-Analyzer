"use client";
import { ShieldCheck, Zap } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Head, LeadTag, nameOf, useStore } from "@/components/shell";
import { Fold } from "@/components/home";
import { WhatsApp } from "@/components/whatsapp";
import { FREE_SERVICE, GUIDE, monthlyCost, RATES, RATES_FROM, rupees } from "@/lib/waba";

const MODES = [
  [false, ShieldCheck, "Verify before sending", "The AI writes. You read it and press send."],
  [true, Zap, "Automatic", "The AI writes and sends by itself. Hard questions still wait for you."],
] as const;

export default function Page() {
  const { calls, me, autoSend, post, toast } = useStore();
  const chats = calls.filter((c) => c.status === "done" && c.analysis);
  const [id, setId] = useState("");
  const call = chats.find((c) => c.id === id) ?? chats[0];
  const manager = me.role !== "caller";
  const choose = async (auto: boolean) => { try { await post("/api/rules", { autoSend: auto }); toast(auto ? "Automatic is on for new messages." : "Every message now needs approval."); } catch (e) { toast((e as Error).message); } };
  return (
    <>
      <Head title="WhatsApp" sub={manager ? "Pick one of these two, then press Play demo chat." : "Your follow-up chats. Your manager chooses how messages are sent."} />
      <div className="two" role="radiogroup" aria-label="Sending mode" style={{ marginBottom: 20 }}>{MODES.map(([auto, Icon, title, text]) => (
        <button key={title} role="radio" aria-checked={autoSend === auto} disabled={!manager} className="card mode" onClick={() => choose(auto)}><span className="tile"><Icon size={20} /></span><span><b>{title}</b><span className="mute">{text}</span></span></button>))}
      </div>
      {call ? <div className="card">
        <div className="row between" style={{ marginBottom: 20 }}>
          <div className="row"><h2>{nameOf(call)}</h2><LeadTag lead={call.lead!.category} /><Link className="btn sm" href={`/calls/${call.id}`}>Open call</Link></div>
          {chats.length > 1 && <select className="in" style={{ width: "auto" }} aria-label="Conversation" value={call.id} onChange={(e) => setId(e.target.value)}>{chats.map((c) => <option key={c.id} value={c.id}>{nameOf(c)}, {c.caller}</option>)}</select>}
        </div>
        <WhatsApp key={call.id} call={call} wide />
      </div> : <div className="card"><p className="mute">No chats yet. A chat starts after a call is analysed.</p></div>}
      <Fold title="What does a message cost?"><Costs /></Fold>
    </>
  );
}

function Costs() {
  const [n, setN] = useState({ customers: 10000, replies: 3, numbers: 1 }), m = monthlyCost(n.customers, n.replies, n.numbers);
  const Num = ({ k, text, max }: { k: keyof typeof n; text: string; max: number }) => <label className="field">{text}<input className="in" type="number" min={k === "numbers" ? 1 : 0} max={max} value={n[k]} onChange={(e) => setN({ ...n, [k]: Math.min(max, Math.max(0, Math.floor(Number(e.target.value) || 0))) })} /></label>;
  return (
    <div className="two" >
      <div className="card"><h2>Which category is a message in?</h2><p className="mute" style={{ margin: "4px 0 10px" }}>The app labels every message by these rules. Meta has the final say on templates and can move one to Marketing.</p>
        <div className="scroll"><table><thead><tr><th>Category</th><th>When it applies</th><th className="num">Each</th></tr></thead><tbody>{GUIDE.map((g) => <tr key={g.category}><td><b>{g.name}</b></td><td>{g.when}<br /><span className="small mute">{g.example}</span></td><td className="num">{rupees(RATES[g.category], 4)}</td></tr>)}</tbody></table></div>
        <p className="small mute" style={{ marginTop: 10 }}>Meta&apos;s INR rates for India from {RATES_FROM}, before GST and any provider fee. You pay only for delivered messages. The first {FREE_SERVICE.toLocaleString("en-IN")} service messages a month on each number are free.</p></div>
      <div className="card stack"><h2>Monthly cost</h2><div className="grid">{Num({ k: "customers", text: "Customers messaged", max: 10_000_000 })}{Num({ k: "replies", text: "Replies to each", max: 100 })}{Num({ k: "numbers", text: "WhatsApp numbers", max: 1000 })}</div>
        <dl style={{ gridTemplateColumns: "1fr auto" }}><dt>First messages, Marketing: {n.customers.toLocaleString("en-IN")}</dt><dd className="num">{rupees(m.marketing)}</dd><dt>Replies, Service: {m.service.toLocaleString("en-IN")}, of which {m.billed.toLocaleString("en-IN")} billed</dt><dd className="num">{rupees(m.serviceCost)}</dd><dt><b>Total paid to Meta</b></dt><dd className="num"><b>{rupees(m.total)}</b></dd><dt>With 18% GST</dt><dd className="num">{rupees(m.total * 1.18)}</dd></dl>
        <p className="small mute">Assumes each reply goes out within 24 hours of the customer&apos;s message.</p></div>
    </div>
  );
}
