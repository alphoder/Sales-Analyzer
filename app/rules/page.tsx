"use client";
import { ChevronDown, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { useState } from "react";
import { ChangeStatus } from "@/components/approvals";
import { Head, useStore } from "@/components/shell";

export default function Rules() {
  const { rubric, changes, me, post, toast } = useStore(), admin = me.role === "admin";
  const mine = changes?.find((c) => c.status === "waiting" && c.by === me.name && c.rubric !== undefined);
  const [rows, setRows] = useState(mine?.rubric ?? rubric), [saving, setSaving] = useState(false), [open, setOpen] = useState("");
  const total = rows.reduce((n, r) => n + r.max, 0) || 1, top = Math.max(1, ...rows.map((r) => r.max));
  const set = (i: number, patch: object) => setRows(rows.map((r, n) => (n === i ? { ...r, ...patch } : r)));
  async function save(e: React.FormEvent) {
    e.preventDefault(); setSaving(true);
    try { await post("/api/rules", { rubric: rows, by: me.id }); toast(admin ? "Rules saved. Open a call and re-score it to see the change." : "Sent to the admin for approval."); } catch (err) { toast((err as Error).message); }
    setSaving(false);
  }
  return (
    <form onSubmit={save}>
      <Head title="Scoring rules" sub="Every call is scored on these. Click a rule to change it.">
        <button type="button" className="btn" onClick={() => { const id = crypto.randomUUID(); setRows([...rows, { id, name: "", max: 10, critical: false, description: "" }]); setOpen(id); }}><Plus size={15} />Add rule</button>
        <button className="btn primary" disabled={saving}>{saving ? "Saving…" : admin ? "Save rules" : "Send for approval"}</button>
      </Head>
      <ChangeStatus kind="rubric" />
      <div className="card rules">{rows.map((r, i) => { const on = open === r.id; return (
        <div key={r.id} className={on ? "on" : ""}>
          <button type="button" className="rulerow" aria-expanded={on} onClick={() => setOpen(on ? "" : r.id)}>
            <span><b>{r.name || "New rule"}{r.critical && <span className="tag hot"><ShieldCheck size={12} /> Compliance</span>}</b><span className="mute">{r.description || "Describe what good looks like."}</span></span>
            <span className="pts"><span className="bar"><i style={{ width: `${(100 * r.max) / top}%` }} /></span><b>{Math.round((100 * r.max) / total)}%</b></span><ChevronDown size={16} />
          </button>
          {on && <div className="ruleedit">
            <label className="field">Rule<input className="in" autoFocus={!r.name} value={r.name} maxLength={60} onChange={(e) => set(i, { name: e.target.value })} /></label>
            <label className="field">Points<input className="in" type="number" min={1} max={100} value={r.max || ""} onChange={(e) => set(i, { max: Number(e.target.value) })} /></label>
            <label className="field wide">What good looks like<textarea className="in" rows={2} maxLength={400} value={r.description} onChange={(e) => set(i, { description: e.target.value })} /></label>
            <label className="check"><input type="checkbox" checked={r.critical} onChange={(e) => set(i, { critical: e.target.checked })} />Compliance rule: a serious breach fails the call</label>
            <button type="button" className="btn sm" onClick={() => setRows(rows.filter((_, n) => n !== i))}><Trash2 size={13} />Remove rule</button>
          </div>}
        </div>); })}
      </div>
    </form>
  );
}
