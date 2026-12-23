import { CallView } from "@/components/call";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CallView key={id} id={id} />;
}
