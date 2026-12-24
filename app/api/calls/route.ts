import { after } from "next/server";
import { UserError } from "@/lib/gemini";
import { handler } from "@/lib/http";
import { processCall } from "@/lib/pipeline";
import { canSee } from "@/lib/rows";
import { save, saveAudio, state } from "@/lib/store";
import type { Call } from "@/lib/types";

const MAX = 200 * 1024 * 1024;

export const POST = handler(async (req, _ctx, { me }) => {
  const q = new URL(req.url).searchParams;
  if (Number(req.headers.get("content-length")) > MAX) throw new UserError("File is larger than 200 MB.", 413);
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (!bytes.length) throw new UserError("Choose a recording first.");
  if (bytes.length > MAX) throw new UserError("File is larger than 200 MB.", 413);
  const caller = me.role === "caller" ? me.name : (q.get("caller") || "").trim().slice(0, 60) || "Unassigned";
  if (!canSee(me, state().people, caller)) throw new UserError("Choose a caller from your own team.", 403);
  const type = req.headers.get("content-type") ?? "";
  const date = Date.parse(`${q.get("date")}T12:00:00`);
  const calledAt = Number.isNaN(date) || date > Date.now() ? Date.now() : date;
  const call: Call = {
    id: crypto.randomUUID(), file: (q.get("file") || "recording").slice(0, 80), mime: /^(audio|video)\/[\w.+-]+$/.test(type) ? type : "application/octet-stream",
    caller, created: Date.now(), calledAt, status: "queued", error: null,
    seconds: Math.max(0, Number(q.get("seconds")) || 0), language: "", transcribedBy: "", turns: [], silences: null, analysis: null, previousScore: null, lead: null,
    stage: "New", chat: [], draft: "", draftOptions: [], alert: null, optedOut: false,
  };
  await saveAudio(call.id, bytes);
  state().calls.unshift(call);
  await save();
  after(() => processCall(call, false));
  return Response.json({ id: call.id });
});
