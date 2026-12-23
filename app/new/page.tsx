"use client";
import { Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, Head, useStore } from "@/components/shell";

export default function New() {
  const { refresh, toast } = useStore(), router = useRouter();
  const [file, setFile] = useState<File | null>(null), [sending, setSending] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!file) return toast("Choose a recording first.");
    const caller = String(new FormData(e.currentTarget).get("caller"));
    setSending(true);
    try {
      const { id } = await api<{ id: string }>(`/api/calls?${new URLSearchParams({ file: file.name, caller })}`, { method: "POST", body: file, headers: { "Content-Type": file.type || "application/octet-stream" } });
      await refresh();
      router.push(`/calls/${id}`);
    } catch (err) { toast((err as Error).message); setSending(false); }
  }
  return (
    <>
      <Head title="Add a call" sub="Any language. The speakers and language are detected for you." />
      <form className="card stack" style={{ maxWidth: 620 }} onSubmit={submit}>
        <label className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); setFile(e.dataTransfer.files[0] ?? null); }}>
          <span className="tile" style={{ width: 43, height: 43, borderRadius: 12 }}><Upload size={20} /></span>
          <b>{file ? file.name : "Choose or drop a recording"}</b><span className="small mute">MP3, MP4, WAV or M4A, up to 30 minutes</span>
          <input type="file" accept="audio/*,video/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
        <label className="field">Who made the call?<input className="in" name="caller" list="names" required maxLength={60} autoComplete="off" /></label>
        <datalist id="names"><option value="Rahul" /><option value="Priya" /><option value="Arjun" /></datalist>
        <p className="small mute">The audio is sent to Google Gemini for analysis. Use demo calls only, not real customers.</p>
        <div><button className="btn primary" disabled={sending}>{sending ? "Uploading…" : "Analyse call"}</button></div>
      </form>
    </>
  );
}
