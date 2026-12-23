"use client";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Head, useStore } from "@/components/shell";

export default function Rules() {
  const { rubric, post, toast } = useStore();
  const [rows, setRows] = useState(rubric), [saving, setSaving] = useState(false);
  const set = (i: number, patch: object) => setRows(rows.map((r, n) => (n === i ? { ...r, ...patch } : r)));
  async function save(e: React.FormEvent) {
    e.preventDefault(); setSaving(true);
    try { await post("/api/rules", { rubric: rows }); toast("Rules saved. Open a call and re-score it to see the change."); } catch (err) { toast((err as Error).message); }
    setSaving(false);
  }
  return (
    <form onSubmit={save}>
      <Head title="Scoring rules" sub="Every call is scored against these. Totals are converted to a score out of 100.">
        <button type="button" className="btn" onClick={() => setRows([...rows, { id: crypto.randomUUID(), name: "", max: 10, critical: false, description: "" }])}><Plus size={15} />Add rule</button>
        <button className="btn primary" disabled={saving}>{saving ? "Saving…" : "Save rules"}</button>
      </Head>
      <div className="stack">{rows.map((r, i) => (
        <div className="card rule" key={r.id}>
          <label className="field">Rule<input className="in" value={r.name} maxLength={60} onChange={(e) => set(i, { name: e.target.value })} /></label>
          <label className="field">Points<input className="in" type="number" min={1} max={100} value={r.max || ""} onChange={(e) => set(i, { max: Number(e.target.value) })} /></label>
          <label className="check"><input type="checkbox" checked={r.critical} onChange={(e) => set(i, { critical: e.target.checked })} />Compliance rule</label>
          <button type="button" className="btn sm" style={{ marginBottom: 5 }} onClick={() => setRows(rows.filter((_, n) => n !== i))} aria-label={`Remove ${r.name || "rule"}`}>Remove</button>
          <label className="field wide">What good looks like<textarea className="in" rows={2} maxLength={400} value={r.description} onChange={(e) => set(i, { description: e.target.value })} /></label>
        </div>))}
      </div>
    </form>
  );
}
