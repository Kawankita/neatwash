import type { Metadata } from "next";
import { headers } from "next/headers";
import { AdminShell } from "@/components/admin/AdminShell";
import { requireAdminPage } from "@/lib/auth";

export const metadata: Metadata = {
  title: {
    default: "Dashboard Admin",
    template: "%s · NeatWash Admin",
  },
  robots: { index: false, follow: false },
};

const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem('neatwash-admin-theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark');}}catch(e){}})();`;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdminPage();
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <>
      <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <AdminShell user={user}>{children}</AdminShell>
    </>
  );
}
