"use client";
import Link from "next/link";
import { LEADS } from "@/lib/types";
import { Head, LeadTable, useStore } from "./shell";

export function Leads({ lead }: { lead?: string }) {
  const { rows } = useStore();
  const active = lead && lead in LEADS ? lead : undefined;
  return (
    <>
      <Head title="Leads" sub="Sorted by the AI from what was said on each call. Rows marked Sample are invented." />
      <nav className="filters" aria-label="Filter leads">
        <Link className="btn sm" href="/leads" aria-current={active ? undefined : "page"}>All {rows.length}</Link>
        {Object.entries(LEADS).map(([k, t]) => <Link key={k} className="btn sm" href={`/leads?lead=${k}`} aria-current={active === k ? "page" : undefined}>{t} {rows.filter((r) => r.lead === k).length}</Link>)}
      </nav>
      <div className="card"><LeadTable rows={rows.filter((r) => !active || r.lead === active)} /></div>
    </>
  );
}
