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
      <Head title={own ? "My customers" : "Customers"} sub="Hot is ready to buy. Warm is interested. Cold is not interested yet." />
      <FilterBar />
      <div className="card"><input className="in" type="search" style={{ marginBottom: 14 }} aria-label="Find a customer or caller" placeholder="Find a customer or caller" value={q} onChange={(e) => setQ(e.target.value)} />
        <DataTable file="leads" id={(r) => r.key} sort={[own ? 1 : 2, -1]} rows={rows.filter((r) => `${r.customer} ${r.caller} ${r.city}`.toLowerCase().includes(find))}
          cols={[COL.customer, ...(own ? [] : [COL.caller]), { ...COL.date, extra: true }, { ...COL.minutes, extra: true }, COL.lead, { ...COL.leadScore, extra: true }, { ...COL.grade, extra: true }, { ...COL.score, head: "Call score", extra: true }, { head: "Person", extra: true, val: (r) => r.tags.join("; "), cell: (r) => <span className="taglist"><Tags tags={r.tags.slice(0, 3)} />{r.tags.length > 3 && <span className="small mute">+{r.tags.length - 3}</span>}</span> }, COL.remark, COL.stage]} /></div>
      <p className="small mute" style={{ marginTop: 14 }}>Names marked Sample are made up for this demo.</p>
    </>
  );
}
