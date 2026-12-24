import { Team } from "@/components/team";
export default async function Page({ searchParams }: { searchParams: Promise<{ show?: string }> }) { return <Team help={(await searchParams).show === "help"} />; }
