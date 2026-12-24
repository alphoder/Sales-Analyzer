import { after } from "next/server";
import { BOOKED, openers } from "@/lib/agent";
import { UserError } from "@/lib/gemini";
import { handler } from "@/lib/http";
import { customerReply, processCall, sendMessage } from "@/lib/pipeline";
import { canSee } from "@/lib/rows";
import { findCall, removeCall, save, state } from "@/lib/store";
import { STAGES } from "@/lib/types";

export const POST = handler(async (req, { params }: { params: Promise<{ id: string; action: string }> }, { me }) => {
  const { id, action } = await params;
  const call = findCall(id);
  if (!call || !canSee(me, state().people, call.caller)) throw new UserError("Call not found.", 404);
  const body = await req.json().catch(() => ({}));

  if (action === "rescore" || action === "retry") {
    if (!["done", "error", "not_connected"].includes(call.status)) throw new UserError("This call is still being processed.");
    call.status = "queued";
    await save();
    // A failed analysis keeps its transcript, so do not pay to transcribe twice.
    after(() => processCall(call, call.turns.length > 0));
  } else if (action === "delete") {
    if (me.role !== "admin") throw new UserError("Only an admin can delete a call.", 403);
    if (["queued", "transcribing", "analysing"].includes(call.status)) throw new UserError("Wait for this call to finish processing.");
    await removeCall(id);
  } else if (action === "followup") {
    const task = call.analysis?.followups[Number(body.index)];
    if (!task) throw new UserError("Follow-up not found.", 404);
    task.done = body.done === true;
    await save();
  } else if (action === "restart") {
    // Demo only: puts the chat back to how it was straight after the call.
    if (!call.analysis) throw new UserError("Wait for the analysis to finish.");
    Object.assign(call, { chat: [], alert: null, optedOut: false, lead: call.analysis.lead, draft: call.analysis.whatsapp, draftOptions: openers(call), analysis: { ...call.analysis, followups: call.analysis.followups.filter((f) => f.line !== BOOKED) }, stage: call.stage === "Interested" ? "Contacted" : call.stage });
    await save();
  } else if (action === "stage") {
    if (!STAGES.includes(body.stage)) throw new UserError("Unknown stage.");
    call.stage = body.stage;
    if (["Quote sent", "Won", "Lost"].includes(call.stage)) call.alert = null;
    await save();
  } else if (action === "send" || action === "reply") {
    const text = String(body.text ?? "").trim().slice(0, 1500);
    if (!call.analysis || !call.lead) throw new UserError("Wait for the analysis to finish.");
    if (!text) throw new UserError("Write a message first.");
    if (call.optedOut || (action === "send" && call.lead.category === "not_interested")) throw new UserError("This customer does not want messages.");
    if (action === "reply") await customerReply(call, text);
    else {
      sendMessage(call, text, body.auto === true && text === call.draft);
      await save();
    }
  } else throw new UserError("Not found.", 404);
  return Response.json({ ok: true });
});
