"use client";
import { useState } from "react";
import { busy, Head, useStore } from "@/components/shell";

const STATUS: Record<string, string> = { done: "Analysed", error: "Failed", not_connected: "Not connected" };
export default function Recordings() {
  const { calls, post, toast } = useStore();
  const [asking, setAsking] = useState("");
  const act = async (id: string, action: string, done: string) => { try { await post(`/api/calls/${id}/${action}`); toast(done); } catch (e) { toast((e as Error).message); } setAsking(""); };
  return (
    <>
      <Head title="Recordings" sub="Retry failed recordings, or delete one with its transcript, analysis and chat." />
      <div className="card scroll">{calls.length ? <table><thead><tr><th>File</th><th>Caller</th><th>Added</th><th>Status</th><th className="num">Minutes</th><th /></tr></thead><tbody>{calls.map((c) => (
        <tr key={c.id}><td style={{ overflowWrap: "anywhere" }}>{c.file}</td><td>{c.caller}</td><td>{new Date(c.created).toLocaleDateString([], { day: "numeric", month: "short" })}</td>
          <td><span className={`tag ${c.status === "error" ? "hot" : ""}`}>{busy(c) ? "Processing" : STATUS[c.status]}</span></td><td className="num">{(c.seconds / 60).toFixed(1)}</td>
          <td><div className="row" style={{ justifyContent: "flex-end", flexWrap: "nowrap" }}>{asking === c.id
            ? <><button className="btn sm" onClick={() => setAsking("")}>Keep</button><button className="btn sm danger" onClick={() => act(c.id, "delete", `${c.file} deleted.`)}>Delete for good</button></>
            : <>{c.status === "error" && <button className="btn sm" onClick={() => act(c.id, "retry", "Trying again.")}>Retry</button>}<button className="btn sm" disabled={busy(c)} aria-label={`Delete ${c.file}`} onClick={() => setAsking(c.id)}>Delete</button></>}</div></td></tr>))}
      </tbody></table> : <p className="mute">No recordings yet.</p>}</div>
    </>
  );
}
