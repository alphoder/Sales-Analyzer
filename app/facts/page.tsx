"use client";
import { useState } from "react";
import { ChangeStatus } from "@/components/approvals";
import { Head, useStore } from "@/components/shell";

export default function Facts() {
  const { facts, changes, me, post, toast } = useStore(), admin = me.role === "admin";
  const mine = changes?.find((c) => c.status === "waiting" && c.by === me.name && c.facts !== undefined);
  const [text, setText] = useState(mine?.facts ?? facts), [saving, setSaving] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault(); setSaving(true);
    try { await post("/api/rules", { facts: text, by: me.id }); toast(admin ? "Product facts saved." : "Sent to the admin for approval."); } catch (err) { toast((err as Error).message); }
    setSaving(false);
  }
  return (
    <form onSubmit={save}>
      <Head title="Product facts" sub="Coaching and WhatsApp drafts are told to use only these claims."><button className="btn primary" disabled={saving}>{saving ? "Saving…" : admin ? "Save facts" : "Send for approval"}</button></Head>
      <ChangeStatus kind="facts" />
      <div className="card"><textarea className="in" aria-label="Approved product facts" rows={16} maxLength={8000} value={text} onChange={(e) => setText(e.target.value)} /></div>
    </form>
  );
}
