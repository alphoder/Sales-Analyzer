"use client";
import Link from "next/link";
import { useState } from "react";
import { Head, useStore } from "@/components/shell";
import { FLOORS, ROLES, type Person, type Role } from "@/lib/types";

export default function People() {
  const { people, me, real, withPassword = [], post, toast } = useStore(), [setting, setSetting] = useState("");
  const [name, setName] = useState(""), [role, setRole] = useState<Role>("caller"), [saving, setSaving] = useState(false);
  async function save(next: Partial<Person>[], done: string) {
    setSaving(true);
    try { await post("/api/people", { people: next }); toast(done); return true; } catch (e) { toast((e as Error).message); return false; } finally { setSaving(false); }
  }
  async function setPassword(e: React.FormEvent<HTMLFormElement>, p: Person) {
    e.preventDefault(); setSaving(true);
    try { await post("/api/password", { id: p.id, password: new FormData(e.currentTarget).get("password") }); setSetting(""); toast(`${p.name} can now sign in with that password. Tell them in person.`); } catch (err) { toast((err as Error).message); }
    setSaving(false);
  }
  const edit = (p: Person, patch: Partial<Person>) => save(people.map((x) => (x.id === p.id ? { ...x, ...patch } : x)), `${p.name} updated.`);
  const options = (Object.keys(ROLES) as Role[]).map((r) => <option key={r} value={r}>{ROLES[r]}</option>);
  return (
    <>
      <Head title="Access & mapping" sub="Who can see what, which floor they sit on, and who they report to." />
      <form className="card row" style={{ marginBottom: 20, alignItems: "flex-end" }} onSubmit={async (e) => { e.preventDefault(); if (await save([...people, { name, role }], `${name.trim()} added.`)) setName(""); }}>
        <label className="field" style={{ flex: "1 1 220px" }}>Name<input className="in" value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} autoComplete="off" /></label>
        <label className="field">Role<select className="in" value={role} onChange={(e) => setRole(e.target.value as Role)}>{options}</select></label>
        <button className="btn primary" disabled={saving}>Add person</button>
      </form>
      <div className="card scroll"><table><thead><tr><th>Name</th><th>Role</th><th>Floor</th><th>Reports to</th><th>Sign-in</th><th /></tr></thead><tbody>{people.map((p) => (
        <tr key={p.id}><td>{p.name}{p.id === me.id && <span className="small mute"> (you)</span>}</td>
          <td><select className="in" style={{ width: "auto" }} aria-label={`Role for ${p.name}`} value={p.role} disabled={saving || p.id === me.id} onChange={(e) => save(people.map((x) => (x.id === p.id ? { ...x, role: e.target.value as Role } : x)), `${p.name} is now ${ROLES[e.target.value as Role].toLowerCase()}.`)}>{options}</select></td>
          <td>{p.role === "admin" ? "" : <select className="in" style={{ width: "auto" }} aria-label={`Floor for ${p.name}`} value={p.floor} disabled={saving} onChange={(e) => edit(p, { floor: e.target.value })}><option value="">None</option>{FLOORS.map((f) => <option key={f}>{f}</option>)}</select>}</td>
          <td>{p.role === "admin" ? "" : <select className="in" style={{ width: "auto" }} aria-label={`Manager of ${p.name}`} value={p.reportsTo} disabled={saving} onChange={(e) => edit(p, { reportsTo: e.target.value })}><option value="">Nobody</option>{people.filter((m) => m.role === "manager" && m.id !== p.id).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>}</td>
          <td>{p.id === real.id ? <Link href="/account">Change yours</Link> : setting === p.id
            ? <form className="row" style={{ flexWrap: "nowrap" }} onSubmit={(e) => setPassword(e, p)}><input className="in" style={{ width: 170 }} type="password" name="password" aria-label={`New password for ${p.name}`} placeholder="10 or more characters" required minLength={10} maxLength={200} autoComplete="new-password" autoFocus /><button className="btn sm primary" disabled={saving}>Save</button><button type="button" className="btn sm" onClick={() => setSetting("")}>Cancel</button></form>
            : <button className="btn sm" onClick={() => setSetting(p.id)} aria-label={`Set password for ${p.name}`}>{withPassword.includes(p.id) ? "Reset password" : "Set password"}</button>}</td>
          <td className="num"><button className="btn sm" disabled={saving || p.id === me.id} aria-label={`Remove ${p.name}`} onClick={() => save(people.filter((x) => x.id !== p.id), `${p.name} removed. Their calls are kept.`)}>Remove</button></td></tr>))}
      </tbody></table></div>
    </>
  );
}
