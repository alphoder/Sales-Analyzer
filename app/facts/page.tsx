"use client";
import { useState } from "react";
import { Head, useStore } from "@/components/shell";

export default function Facts() {
  const { facts, post, toast } = useStore();
  const [text, setText] = useState(facts), [saving, setSaving] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault(); setSaving(true);
    try { await post("/api/rules", { facts: text }); toast("Product facts saved."); } catch (err) { toast((err as Error).message); }
    setSaving(false);
  }
  return (
    <form onSubmit={save}>
      <Head title="Product facts" sub="Coaching and WhatsApp drafts are told to use only these claims."><button className="btn primary" disabled={saving}>{saving ? "Saving…" : "Save facts"}</button></Head>
      <div className="card"><textarea className="in" aria-label="Approved product facts" rows={16} maxLength={8000} value={text} onChange={(e) => setText(e.target.value)} /></div>
    </form>
  );
}
