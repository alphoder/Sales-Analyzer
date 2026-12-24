"use client";
import { Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { canSee, iso } from "@/lib/rows";
import { api, Head, useStore } from "@/components/shell";

/** How long the recording is, measured in the browser. 0 if it cannot be read. */
const lengthOf = (file: File) => new Promise<number>((done) => {
  const url = URL.createObjectURL(file), audio = new Audio(), end = (n: number) => { URL.revokeObjectURL(url); done(Number.isFinite(n) ? n : 0); };
  audio.preload = "metadata"; audio.onloadedmetadata = () => end(audio.duration); audio.onerror = () => end(0); setTimeout(() => end(0), 5000);
  audio.src = url;
});

export default function New() {
  const { refresh, toast, me, people } = useStore(), router = useRouter();
  const [file, setFile] = useState<File | null>(null), [sending, setSending] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!file) return toast("Choose a recording first.");
    const form = new FormData(e.currentTarget);
    const caller = me.role === "caller" ? me.name : String(form.get("caller"));
    setSending(true);
    try {
      const { id } = await api<{ id: string }>(`/api/calls?${new URLSearchParams({ file: file.name, caller, date: String(form.get("date")), seconds: String(await lengthOf(file)) })}`, { method: "POST", body: file, headers: { "Content-Type": file.type || "application/octet-stream" } });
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
        {me.role !== "caller" && <label className="field">Who made the call?<select className="in" name="caller" required defaultValue=""><option value="" disabled>Choose a caller</option>{people.filter((p) => p.role === "caller" && canSee(me, people, p.name)).map((p) => <option key={p.id}>{p.name}</option>)}</select></label>}
        <label className="field">When was the call?<input className="in" type="date" name="date" required defaultValue={iso(Date.now())} max={iso(Date.now())} /></label>
        <p className="small mute">The audio is sent to an outside AI service for analysis. Use demo calls only, not real customers.</p>
        <div><button className="btn primary" disabled={sending}>{sending ? "Uploading…" : "Analyse call"}</button></div>
      </form>
    </>
  );
}
