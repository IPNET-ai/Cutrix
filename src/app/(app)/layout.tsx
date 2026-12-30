import { logoutAction } from "@/app/actions";
import { Nav } from "@/components/nav";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const { appName, companyName } = await getSettings();
  return (
    <div className="min-h-screen md:grid md:grid-cols-[15rem_1fr]">
      <aside className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white p-4 md:flex-col md:items-stretch md:justify-start md:border-b-0 md:border-r">
        <div>
          <p className="font-semibold">{appName}</p>
          <p className="text-xs text-slate-500">{companyName}</p>
        </div>
        <Nav />
        <form action={logoutAction} className="md:mt-auto">
          <button className="btn-ghost w-full">Déconnexion</button>
        </form>
      </aside>
      <main className="min-w-0 p-4 md:p-8">{children}</main>
    </div>
  );
}
