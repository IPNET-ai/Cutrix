import { redirect } from "next/navigation";
import { loginAction } from "@/app/actions";
import { ActionForm } from "@/components/forms";
import { currentAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";

export default async function LoginPage() {
  if (await currentAdmin()) redirect("/");
  const { appName } = await getSettings();
  return (
    <main className="grid min-h-screen place-items-center p-4">
      <div className="card w-full max-w-sm !p-6">
        <h1 className="mb-1 text-xl font-semibold">{appName}</h1>
        <p className="mb-5 text-sm text-slate-500">Connexion administrateur</p>
        <ActionForm action={loginAction} submit="Se connecter" className="grid gap-4">
          <label className="field">Adresse e-mail<input type="email" name="email" autoComplete="username" required /></label>
          <label className="field">Mot de passe<input type="password" name="password" autoComplete="current-password" required /></label>
        </ActionForm>
      </div>
    </main>
  );
}
