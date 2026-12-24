"use client";
import { useState } from "react";
import { Head, useStore } from "@/components/shell";

export default function Account() {
  const { real, post, leave, toast } = useStore(), [saving, setSaving] = useState(false);
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form);
    if (f.get("password") !== f.get("again")) return toast("The two new passwords are not the same.");
    setSaving(true);
    try { await post("/api/password", { current: f.get("current"), password: f.get("password") }); form.reset(); toast("Password changed. You are signed out on other devices."); } catch (err) { toast((err as Error).message); }
    setSaving(false);
  }
  return (
    <>
      <Head title="Change password" sub={`For ${real.name}. Use at least 10 characters.`}><button className="btn" onClick={leave}>Sign out</button></Head>
      <form className="card stack" style={{ maxWidth: 420 }} onSubmit={save}>
        <input type="hidden" autoComplete="username" value={real.name} readOnly />
        <label className="field">Current password<input className="in" type="password" name="current" required autoComplete="current-password" /></label>
        <label className="field">New password<input className="in" type="password" name="password" required minLength={10} maxLength={200} autoComplete="new-password" /></label>
        <label className="field">New password again<input className="in" type="password" name="again" required minLength={10} maxLength={200} autoComplete="new-password" /></label>
        <div><button className="btn primary" disabled={saving}>{saving ? "Saving…" : "Change password"}</button></div>
      </form>
    </>
  );
}
