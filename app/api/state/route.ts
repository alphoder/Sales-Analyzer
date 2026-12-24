import { handler } from "@/lib/http";
import { state } from "@/lib/store";
export const dynamic = "force-dynamic";
export const GET = handler(async () => Response.json(state(), { headers: { "Cache-Control": "no-store" } }));
