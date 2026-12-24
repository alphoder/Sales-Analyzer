"use client";
import { useEffect, useState } from "react";
import { LEADS } from "@/lib/types";
import { Head, Tags, useStore } from "./shell";
import { COL, DataTable, FilterBar, useFiltered } from "./table";

export function Leads({ lead, caller }: { lead?: string; caller?: string }) {
  const { me, setFilters } = useStore(), { rows } = useFiltered(), [q, setQ] = useState("");
  useEffect(() => { if (lead || caller) setFilters({ period: "all", ...(lead && lead in LEADS && { lead }), ...(caller && { caller }) }); }, [lead, caller, setFilters]);
  const find = q.trim().toLowerCase(), own = me.role === "caller";
  return (
    <>
      <Head title={own ? "My leads" : "Leads"} sub="Filter by anything the AI found in the call. Click a column to sort. Rows marked Sample are invented." />
      <FilterBar />
      <div className="card"><input className="in" type="search" style={{ marginBottom: 14 }} aria-label="Find a customer or caller" placeholder="Find a customer or caller" value={q} onChange={(e) => setQ(e.target.value)} />
        <DataTable file="leads" id={(r) => r.key} sort={[own ? 1 : 2, -1]} rows={rows.filter((r) => `${r.customer} ${r.caller} ${r.city}`.toLowerCase().includes(find))}
          cols={[COL.customer, ...(own ? [] : [COL.caller]), COL.date, COL.minutes, COL.lead, COL.leadScore, COL.grade, { ...COL.score, head: "Call score" }, { head: "Person", val: (r) => r.tags.join("; "), cell: (r) => <span className="taglist"><Tags tags={r.tags.slice(0, 3)} />{r.tags.length > 3 && <span className="small mute">+{r.tags.length - 3}</span>}</span> }, COL.remark, COL.stage]} /></div>
    </>
  );
}
