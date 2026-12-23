import { state } from "@/lib/store";
export const dynamic = "force-dynamic";
export const GET = () => Response.json(state(), { headers: { "Cache-Control": "no-store" } });
