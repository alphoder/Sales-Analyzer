import fs from "node:fs/promises";
import { UserError } from "@/lib/gemini";
import { handler } from "@/lib/http";
import { canSee } from "@/lib/rows";
import { audioPath, findCall, state } from "@/lib/store";

/** Supports byte ranges: without them browsers cannot jump to a moment in the recording. */
export const GET = handler(async (req, { params }: { params: Promise<{ id: string }> }, { me }) => {
  const call = findCall((await params).id);
  if (!call || !canSee(me, state().people, call.caller)) throw new UserError("Call not found.", 404);
  const file = await fs.readFile(audioPath(call.id)).catch(() => { throw new UserError("This recording is kept on the computer it was added from.", 404); });
  const headers: Record<string, string> = { "Content-Type": call.mime, "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store", "Accept-Ranges": "bytes" };
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (!m || (!m[1] && !m[2])) return new Response(new Uint8Array(file), { headers });
  const size = file.length;
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  return new Response(new Uint8Array(file.subarray(start, end + 1)), { status: 206, headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}` } });
});
