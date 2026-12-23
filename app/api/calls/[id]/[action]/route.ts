import { after } from "next/server";
import { UserError } from "@/lib/gemini";
import { handler } from "@/lib/http";
import { customerReply, processCall } from "@/lib/pipeline";
import { findCall, save } from "@/lib/store";
import { STAGES } from "@/lib/types";

export const POST = handler(async (req, { params }: { params: Promise<{ id: string; action: string }> }) => {
  const { id, action } = await params;
  const call = findCall(id);
  if (!call) throw new UserError("Call not found.", 404);
  const body = await req.json().catch(() => ({}));

  if (action === "rescore" || action === "retry") {
    if (!["done", "error", "not_connected"].includes(call.status)) throw new UserError("This call is still being processed.");
    call.status = "queued";
    // A failed analysis keeps its transcript, so do not pay to transcribe twice.
    after(() => processCall(call, call.turns.length > 0));
  } else if (action === "stage") {
    if (!STAGES.includes(body.stage)) throw new UserError("Unknown stage.");
    call.stage = body.stage;
    save();
  } else if (action === "send" || action === "reply") {
    const text = String(body.text ?? "").trim().slice(0, 1500);
    if (!call.analysis || !call.lead) throw new UserError("Wait for the analysis to finish.");
    if (!text) throw new UserError("Write a message first.");
    if (call.optedOut || (action === "send" && call.lead.category === "not_interested")) throw new UserError("This customer does not want messages.");
    if (action === "reply") await customerReply(call, text);
    else {
      call.chat.push({ from: "caller", text, at: Date.now() });
      call.draft = "";
      save();
    }
  } else throw new UserError("Not found.", 404);
  return Response.json({ ok: true });
});
