import { changePassword, saveSettings } from "@/app/actions";
import { ActionForm } from "@/components/forms";
import { Title } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";

const FIELDS = [
  ["appName", "Nom de l’application"], ["companyName", "Raison sociale"], ["address", "Adresse"], ["city", "Ville"],
  ["phone", "Téléphone"], ["email", "E-mail"], ["taxId", "ICE / identifiant fiscal"], ["tradeRegister", "Registre de commerce"],
  ["bankAccount", "RIB / IBAN"], ["currency", "Devise (code à 3 lettres)"], ["defaultVatRate", "TVA par défaut %"], ["invoiceFooter", "Pied de facture"],
] as const;

export default async function SettingsPage() {
  await requireAdmin();
  const settings = await getSettings();
  return (
    <>
      <Title>Paramètres</Title>
      <ActionForm action={saveSettings} submit="Enregistrer" className="card grid max-w-3xl gap-4 sm:grid-cols-2">
        {FIELDS.map(([name, label]) => (
          <label key={name} className="field">{label}<input name={name} defaultValue={String(settings[name])} /></label>
        ))}
      </ActionForm>
      <h2 className="mb-2 mt-8 font-semibold">Mot de passe</h2>
      <ActionForm action={changePassword} submit="Changer le mot de passe" className="card grid max-w-3xl gap-4 sm:grid-cols-2">
        <label className="field">Mot de passe actuel<input type="password" name="current" autoComplete="current-password" required /></label>
        <label className="field">Nouveau mot de passe<input type="password" name="next" autoComplete="new-password" minLength={10} required /></label>
      </ActionForm>
    </>
  );
}
