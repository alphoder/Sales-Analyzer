import { Leads } from "@/components/leads";
export default async function Page({ searchParams }: { searchParams: Promise<{ lead?: string }> }) {
  return <Leads lead={(await searchParams).lead} />;
}
