"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  ChevronDown,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  Search,
  ShoppingBag,
  Sparkles,
  Sun,
  Users,
  WalletCards,
  BarChart3,
  WashingMachine,
  X,
  Package,
} from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import { useLivePolling } from "@/hooks/use-live-polling";
import { cn, initials } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutGrid;
  exact?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/admin", label: "Overview", icon: LayoutGrid, exact: true },
  { href: "/admin/orders", label: "Pesanan", icon: ShoppingBag },
  { href: "/admin/services", label: "Layanan", icon: Package },
  { href: "/admin/payments", label: "Pembayaran", icon: WalletCards },
  { href: "/admin/customers", label: "Pelanggan", icon: Users },
  { href: "/admin/reports", label: "Laporan", icon: BarChart3 },
];

function useActive(href: string, exact?: boolean) {
  const pathname = usePathname();
  return exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

const ADMIN_REFRESH_MS = 8000;

function formatLiveClock(timestamp: number): string {
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date(timestamp));
}

export function AdminShell({ user, children }: { user: SessionUser; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [search, setSearch] = useState("");
  const [profileOpen, setProfileOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  // Keeps every admin page (stats, orders, payments, drawer data) live without
  // a manual browser refresh. Pauses while hidden and refreshes on refocus.
  const live = useLivePolling(
    () => {
      router.refresh();
    },
    { enabled: !loggingOut, intervalMs: ADMIN_REFRESH_MS },
  );

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setProfileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
        setProfileOpen(false);
      }
      if (
        event.key === "/" &&
        !(event.target instanceof HTMLInputElement) &&
        !(event.target instanceof HTMLTextAreaElement) &&
        !(event.target instanceof HTMLSelectElement)
      ) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    const onClick = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onClick);
    };
  }, []);

  useEffect(() => {
    if (mobileOpen) {
      const previous = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = previous;
      };
    }
  }, [mobileOpen]);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      window.localStorage.setItem("neatwash-admin-theme", next ? "dark" : "light");
    } catch {
      // localStorage may be blocked; theme simply won't persist.
    }
  };

  const onSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const query = search.trim();
    router.push(query ? `/admin/orders?search=${encodeURIComponent(query)}` : "/admin/orders");
  };

  const logout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  };

  return (
    <div className="admin-shell min-h-dvh bg-admin-canvas font-admin text-admin-ink">
      <a
        href="#admin-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[80] focus:rounded-full focus:bg-admin-charcoal focus:px-4 focus:py-2 focus:text-[13px] focus:font-semibold focus:text-admin-on-charcoal"
      >
        Lewati ke konten
      </a>

      <header className="sticky top-0 z-40 border-b border-admin-border bg-admin-surface/85 backdrop-blur-xl">
        <div className="mx-auto flex h-[68px] max-w-[1480px] items-center gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Buka menu navigasi"
            aria-expanded={mobileOpen}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-admin-subtle text-admin-ink transition-colors hover:bg-admin-border/60 lg:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <Link href="/admin" className="flex shrink-0 items-center gap-2.5" aria-label="NeatWash Admin — Overview">
            <span className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-[#F45D22] text-white shadow-[0_8px_18px_-8px_rgba(244,93,34,0.7)]">
              <WashingMachine className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="leading-none">
              <span className="block font-display text-[18px] font-bold tracking-tight text-admin-ink">NeatWash</span>
              <span className="mt-1 hidden text-[10px] font-medium uppercase tracking-[0.14em] text-admin-muted sm:block">
                Smart Laundry
              </span>
            </span>
          </Link>

          <nav
            aria-label="Navigasi admin"
            className="mx-auto hidden items-center gap-0.5 rounded-full bg-admin-charcoal p-1.5 lg:flex"
          >
            {NAV_ITEMS.map((item) => (
              <NavPill key={item.href} item={item} />
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-1.5 lg:ml-0">
            <form onSubmit={onSearch} className="relative hidden xl:block" role="search">
              <label htmlFor="admin-search" className="sr-only">
                Cari pesanan
              </label>
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-admin-muted"
                aria-hidden="true"
              />
              <input
                ref={searchRef}
                id="admin-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari kode / nama…  ( / )"
                maxLength={80}
                className="h-10 w-[210px] rounded-full border border-admin-border bg-admin-subtle pl-10 pr-3 text-[13px] text-admin-ink transition-all placeholder:text-admin-muted focus:w-[260px] focus:border-[#F45D22] focus:bg-admin-surface focus:outline-none focus:ring-2 focus:ring-[#F45D22]/20"
              />
            </form>

            <span
              className="hidden items-center gap-1.5 rounded-full border border-admin-border bg-admin-surface px-3 py-1.5 text-[11px] font-medium tabular-nums text-admin-ink-2 xl:inline-flex"
              title="Data admin diperbarui otomatis tanpa refresh manual"
            >
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-admin-success opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-admin-success" />
              </span>
              {live.lastUpdatedAt ? `Live · ${formatLiveClock(live.lastUpdatedAt)} WIB` : "Live"}
            </span>

            <Link
              href="/admin/orders?status=pending_confirmation"
              aria-label="Lihat pesanan yang menunggu konfirmasi"
              className="relative flex h-11 w-11 items-center justify-center rounded-full text-admin-ink-2 transition-colors hover:bg-admin-subtle hover:text-admin-ink"
            >
              <Bell className="h-[19px] w-[19px]" aria-hidden="true" />
              <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-[#F45D22] ring-2 ring-admin-surface" aria-hidden="true" />
            </Link>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={dark ? "Aktifkan mode terang" : "Aktifkan mode gelap"}
              aria-pressed={dark}
              className="flex h-11 w-11 items-center justify-center rounded-full text-admin-ink-2 transition-colors hover:bg-admin-subtle hover:text-admin-ink"
            >
              {dark ? <Sun className="h-[19px] w-[19px]" aria-hidden="true" /> : <Moon className="h-[19px] w-[19px]" aria-hidden="true" />}
            </button>

            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileOpen((value) => !value)}
                aria-haspopup="menu"
                aria-expanded={profileOpen}
                className="flex min-h-11 items-center gap-2.5 rounded-full py-1 pl-1 pr-2 transition-colors hover:bg-admin-subtle sm:pl-1.5 sm:pr-3"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#F45D22] to-[#C8430A] text-[12px] font-bold text-white">
                  {initials(user.name)}
                </span>
                <span className="hidden text-left leading-tight xl:block">
                  <span className="block text-[13px] font-semibold text-admin-ink">{user.name}</span>
                  <span className="block text-[11px] text-admin-muted">{user.role === "admin" ? "Admin" : "Kurir"} · {user.shift}</span>
                </span>
                <ChevronDown className="hidden h-4 w-4 text-admin-muted xl:block" aria-hidden="true" />
              </button>

              {profileOpen ? (
                <div
                  role="menu"
                  className="absolute right-0 top-[calc(100%+8px)] z-50 w-64 animate-fade-up overflow-hidden rounded-[20px] border border-admin-border bg-admin-surface p-2 shadow-xl"
                >
                  <div className="rounded-2xl bg-admin-subtle px-3.5 py-3">
                    <p className="truncate text-[13px] font-semibold text-admin-ink">{user.name}</p>
                    <p className="truncate text-[12px] text-admin-muted">{user.email}</p>
                  </div>
                  <Link
                    href="/"
                    role="menuitem"
                    className="mt-1.5 flex min-h-11 items-center gap-2.5 rounded-xl px-3.5 text-[13px] font-medium text-admin-ink transition-colors hover:bg-admin-subtle"
                  >
                    <Sparkles className="h-4 w-4 text-admin-muted" aria-hidden="true" />
                    Lihat landing page
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={logout}
                    disabled={loggingOut}
                    className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3.5 text-left text-[13px] font-medium text-admin-danger transition-colors hover:bg-admin-danger/10 disabled:opacity-60"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    {loggingOut ? "Keluar..." : "Keluar dari dashboard"}
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      {mobileOpen ? (
        <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-label="Menu navigasi admin">
          <button
            type="button"
            aria-label="Tutup menu"
            onClick={() => setMobileOpen(false)}
            className="absolute inset-0 h-full w-full cursor-default bg-black/45 backdrop-blur-[2px]"
          />
          <div className="absolute inset-y-0 left-0 flex w-[300px] max-w-[86vw] animate-sheet-in flex-col bg-admin-surface p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <Link href="/admin" className="flex items-center gap-2.5" onClick={() => setMobileOpen(false)}>
                <span className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-[#F45D22] text-white">
                  <WashingMachine className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="font-display text-[18px] font-bold text-admin-ink">NeatWash</span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Tutup menu"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-admin-subtle text-admin-ink"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={onSearch} className="relative mt-5" role="search">
              <label htmlFor="admin-search-mobile" className="sr-only">
                Cari pesanan
              </label>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-admin-muted" aria-hidden="true" />
              <input
                id="admin-search-mobile"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari kode pesanan atau nama…"
                maxLength={80}
                className="h-11 w-full rounded-full border border-admin-border bg-admin-subtle pl-10 pr-4 text-[13px] text-admin-ink focus:border-[#F45D22] focus:bg-admin-surface focus:outline-none"
              />
            </form>

            <nav aria-label="Navigasi admin seluler" className="mt-5 flex flex-1 flex-col gap-1">
              {NAV_ITEMS.map((item) => (
                <MobileNavLink key={item.href} item={item} onNavigate={() => setMobileOpen(false)} />
              ))}
            </nav>

            <div className="border-t border-admin-border pt-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#F45D22] to-[#C8430A] text-[12px] font-bold text-white">
                  {initials(user.name)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-admin-ink">{user.name}</p>
                  <p className="truncate text-[12px] text-admin-muted">{user.email}</p>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Link
                  href="/"
                  className="inline-flex min-h-11 items-center justify-center rounded-full border border-admin-border px-4 text-[13px] font-semibold text-admin-ink"
                >
                  Landing page
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  disabled={loggingOut}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-admin-charcoal px-4 text-[13px] font-semibold text-admin-on-charcoal disabled:opacity-60"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Keluar
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <main id="admin-main" className="mx-auto max-w-[1480px] px-4 pb-14 pt-5 sm:px-6 sm:pt-6">
        {children}
      </main>
    </div>
  );
}

function NavPill({ item }: { item: NavItem }) {
  const active = useActive(item.href, item.exact);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium transition-all",
        active
          ? "bg-admin-surface text-admin-charcoal shadow-sm"
          : "text-white/70 hover:bg-white/10 hover:text-white",
      )}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
      {item.label}
    </Link>
  );
}

function MobileNavLink({ item, onNavigate }: { item: NavItem; onNavigate: () => void }) {
  const active = useActive(item.href, item.exact);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-12 items-center gap-3 rounded-2xl px-3.5 text-[14px] font-medium transition-colors",
        active ? "bg-[#FFE9DF] text-[#C2410C] dark:bg-[#F45D22]/15 dark:text-[#FF9A6C]" : "text-admin-ink-2 hover:bg-admin-subtle hover:text-admin-ink",
      )}
    >
      <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
      {item.label}
    </Link>
  );
}
