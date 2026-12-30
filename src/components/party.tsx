import Link from "next/link";
import { notFound } from "next/navigation";
import { saveParty } from "@/app/actions";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { ActionForm } from "./forms";
import { Badge, Table, Title } from "./ui";

type Kind = "clients" | "fournisseurs";
const LABEL = { clients: ["Clients", "Nouveau client"], fournisseurs: ["Fournisseurs", "Nouveau fournisseur"] } as const;

export async function PartyList({ kind }: { kind: Kind }) {
  await requireAdmin();
  const args = { orderBy: { name: "asc" as const } };
  const list = kind === "clients" ? await db.customer.findMany(args) : await db.supplier.findMany(args);
  return (
    <>
      <Title action={{ href: `/${kind}/nouveau`, label: LABEL[kind][1] }}>{LABEL[kind][0]}</Title>
      <Table
        head={["Nom", "Ville", "Téléphone", "E-mail", ""]}
        empty="Aucun enregistrement."
        rows={list.map((p) => ({
          key: p.id,
          cells: [<Link key="l" href={`/${kind}/${p.id}`}>{p.name}</Link>, p.city, p.phone, p.email, !p.active && <Badge key="b">Inactif</Badge>],
        }))}
      />
    </>
  );
}

export async function PartyForm({ kind, id }: { kind: Kind; id: string }) {
  await requireAdmin();
  const where = { id: Number(id) || 0 };
  const party = id === "nouveau" ? null : kind === "clients" ? await db.customer.findUnique({ where }) : await db.supplier.findUnique({ where });
  if (id !== "nouveau" && !party) notFound();
  const fields = [["name", "Nom / raison sociale"], ["taxId", "ICE / identifiant fiscal"], ["email", "E-mail"], ["phone", "Téléphone"], ["address", "Adresse"], ["city", "Ville"]] as const;
  return (
    <>
      <Title>{party?.name ?? LABEL[kind][1]}</Title>
      <ActionForm action={saveParty} submit="Enregistrer" className="card grid max-w-3xl gap-4 sm:grid-cols-2">
        <input type="hidden" name="kind" value={kind} />
        {party && <input type="hidden" name="id" value={party.id} />}
        {fields.map(([name, label]) => (
          <label key={name} className="field">{label}<input name={name} defaultValue={party?.[name] ?? ""} required={name === "name"} type={name === "email" ? "email" : "text"} /></label>
        ))}
        {party && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={party.active} /> Actif</label>}
      </ActionForm>
    </>
  );
}
