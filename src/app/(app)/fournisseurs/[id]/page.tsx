import { PartyForm } from "@/components/party";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <PartyForm kind="fournisseurs" id={(await params).id} />;
}
