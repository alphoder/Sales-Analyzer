import { Leads } from "@/components/leads";
export default async function Page({ searchParams }: { searchParams: Promise<{ lead?: string; caller?: string }> }) {
  const { lead, caller } = await searchParams;
  return <Leads lead={lead} caller={caller} />;
}
