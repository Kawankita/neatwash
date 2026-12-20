"use client";

import { useMemo, useState } from "react";
import { MapPin, MessageCircle, Search, Users } from "lucide-react";
import type { CustomerWithStats } from "@/lib/db/repository";
import { cn, displayPhoneNumber, formatNumber, formatRupiah, formatShortDateTimeId, initials, normalizePhoneNumber } from "@/lib/utils";

type SortKey = "spent" | "orders" | "recent" | "name";

export function CustomersClient({ customers }: { customers: CustomerWithStats[] }) {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortKey>("spent");

  const summary = useMemo(() => {
    const active = customers.filter((customer) => customer.order_count > 0);
    const totalSpent = customers.reduce((total, customer) => total + customer.total_spent, 0);
    const totalOrders = customers.reduce((total, customer) => total + customer.order_count, 0);
    return {
      total: customers.length,
      active: active.length,
      totalSpent,
      totalOrders,
      avgSpent: active.length > 0 ? Math.round(totalSpent / active.length) : 0,
    };
  }, [customers]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    const list = customers.filter((customer) => {
      if (!query) return true;
      return [customer.name, customer.phone_number, customer.address].join(" ").toLowerCase().includes(query);
    });
    return [...list].sort((a, b) => {
      if (sort === "spent") return b.total_spent - a.total_spent;
      if (sort === "orders") return b.order_count - a.order_count;
      if (sort === "recent") return (b.last_order_at ?? "").localeCompare(a.last_order_at ?? "");
      return a.name.localeCompare(b.name, "id");
    });
  }, [customers, search, sort]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-[26px] font-bold leading-tight tracking-[-0.02em] text-admin-ink sm:text-[30px]">
          Pelanggan
        </h1>
        <p className="mt-1 text-[13px] text-admin-muted">
          Basis pelanggan dari pesanan WhatsApp dan landing page, lengkap dengan riwayat belanja.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total pelanggan" value={formatNumber(summary.total)} note="Terdaftar di database" />
        <StatCard label="Pelanggan aktif" value={formatNumber(summary.active)} note="Pernah membuat pesanan" />
        <StatCard label="Total nilai belanja" value={formatRupiah(summary.totalSpent)} note={`${formatNumber(summary.totalOrders)} pesanan tercatat`} />
        <StatCard label="Rata-rata per pelanggan" value={formatRupiah(summary.avgSpent)} note="Dari pesanan lunas" hero />
      </div>

      <section className="admin-card overflow-hidden">
        <div className="flex flex-col gap-3 p-4 sm:p-5 md:flex-row md:items-center md:justify-between">
          <div className="relative w-full md:max-w-sm">
            <label htmlFor="customers-search" className="sr-only">
              Cari pelanggan
            </label>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-admin-muted" aria-hidden="true" />
            <input
              id="customers-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari nama, nomor HP, atau alamat…"
              className="h-11 w-full rounded-2xl border border-admin-border bg-admin-subtle pl-10 pr-4 text-[13px] text-admin-ink placeholder:text-admin-muted focus:border-[#F45D22] focus:bg-admin-surface focus:outline-none focus:ring-2 focus:ring-[#F45D22]/20"
            />
          </div>
          <div className="flex items-center gap-2.5">
            <label htmlFor="customers-sort" className="shrink-0 text-[12px] font-medium text-admin-muted">
              Urutkan
            </label>
            <select
              id="customers-sort"
              value={sort}
              onChange={(event) => setSort(event.target.value as SortKey)}
              className="h-11 w-full rounded-2xl border border-admin-border bg-admin-subtle px-3.5 text-[13px] font-medium text-admin-ink focus:border-[#F45D22] focus:bg-admin-surface focus:outline-none md:w-[200px]"
            >
              <option value="spent">Belanja tertinggi</option>
              <option value="orders">Pesanan terbanyak</option>
              <option value="recent">Pesanan terbaru</option>
              <option value="name">Nama (A–Z)</option>
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-2.5 border-t border-admin-border px-5 py-14 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-admin-subtle text-admin-muted">
              <Users className="h-6 w-6" aria-hidden="true" />
            </span>
            <h2 className="font-display text-[17px] font-semibold text-admin-ink">Pelanggan tidak ditemukan</h2>
            <p className="max-w-sm text-[13px] leading-relaxed text-admin-muted">
              {search ? "Coba kata kunci lain untuk mencari nama, nomor HP, atau alamat." : "Pelanggan baru akan muncul otomatis saat membuat pesanan."}
            </p>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto border-t border-admin-border md:block">
              <table className="w-full min-w-[900px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-admin-border bg-admin-subtle/60 text-[11px] font-semibold uppercase tracking-wide text-admin-muted">
                    <th scope="col" className="px-6 py-3">Pelanggan</th>
                    <th scope="col" className="px-4 py-3">Alamat utama</th>
                    <th scope="col" className="px-4 py-3 text-right">Pesanan</th>
                    <th scope="col" className="px-4 py-3 text-right">Total belanja</th>
                    <th scope="col" className="px-4 py-3">Pesanan terakhir</th>
                    <th scope="col" className="px-6 py-3 text-right">Kontak</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-admin-border">
                  {filtered.map((customer) => (
                    <tr key={customer.id} className="transition-colors hover:bg-admin-subtle/60">
                      <td className="px-6 py-3.5 align-middle">
                        <div className="flex items-center gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#FFE9DF] to-[#FFD3BF] text-[12px] font-bold text-[#C2410C] dark:from-[#F45D22]/25 dark:to-[#F45D22]/10 dark:text-[#FF9A6C]">
                            {initials(customer.name)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-admin-ink">{customer.name}</p>
                            <p className="mt-0.5 text-[12px] text-admin-muted">{displayPhoneNumber(customer.phone_number)}</p>
                          </div>
                        </div>
                      </td>
                      <td className="max-w-[280px] px-4 py-3.5 align-middle">
                        <p className="flex items-start gap-1.5 text-[12px] leading-relaxed text-admin-ink-2">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-admin-muted" aria-hidden="true" />
                          <span className="line-clamp-2">{customer.address || "-"}</span>
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-right align-middle">
                        <span
                          className={cn(
                            "inline-flex min-w-8 items-center justify-center rounded-full px-2.5 py-1 text-[12px] font-bold tabular-nums",
                            customer.order_count > 0 ? "bg-admin-subtle text-admin-ink" : "bg-admin-subtle/60 text-admin-muted",
                          )}
                        >
                          {customer.order_count}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right align-middle font-semibold tabular-nums text-admin-ink">
                        {formatRupiah(customer.total_spent)}
                      </td>
                      <td className="px-4 py-3.5 align-middle text-[12px] text-admin-ink-2">
                        {customer.last_order_at ? formatShortDateTimeId(customer.last_order_at) : <span className="text-admin-muted">Belum ada</span>}
                      </td>
                      <td className="px-6 py-3.5 text-right align-middle">
                        <a
                          href={`https://wa.me/${normalizePhoneNumber(customer.phone_number)}?text=${encodeURIComponent(`Halo Kak ${customer.name}, ini NeatWash.`)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Chat WhatsApp dengan ${customer.name}`}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-admin-border bg-admin-surface px-3.5 text-[12px] font-semibold text-admin-ink transition-colors hover:border-admin-success/50 hover:text-admin-success"
                        >
                          <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          WhatsApp
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-admin-border border-t border-admin-border md:hidden">
              {filtered.map((customer) => (
                <li key={customer.id} className="px-5 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFE9DF] text-[12px] font-bold text-[#C2410C] dark:bg-[#F45D22]/15 dark:text-[#FF9A6C]">
                        {initials(customer.name)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-semibold text-admin-ink">{customer.name}</p>
                        <p className="mt-0.5 text-[12px] text-admin-muted">{displayPhoneNumber(customer.phone_number)}</p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-semibold tabular-nums text-admin-ink">{formatRupiah(customer.total_spent)}</p>
                      <p className="text-[11px] text-admin-muted">{customer.order_count} pesanan</p>
                    </div>
                  </div>
                  {customer.address ? (
                    <p className="mt-2.5 line-clamp-2 text-[12px] leading-relaxed text-admin-muted">{customer.address}</p>
                  ) : null}
                  <a
                    href={`https://wa.me/${normalizePhoneNumber(customer.phone_number)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-full border border-admin-border bg-admin-surface text-[13px] font-semibold text-admin-ink"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    Chat via WhatsApp
                  </a>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}

function StatCard({ label, value, note, hero = false }: { label: string; value: string; note: string; hero?: boolean }) {
  return (
    <div
      className={cn(
        "flex flex-col gap-2 rounded-[20px] border p-5",
        hero
          ? "border-transparent bg-admin-charcoal text-admin-on-charcoal"
          : "border-admin-border bg-admin-surface",
      )}
    >
      <p className={cn("text-[12px] font-medium", hero ? "text-admin-on-charcoal/70" : "text-admin-muted")}>{label}</p>
      <p
        className={cn(
          "font-display font-bold leading-none tracking-[-0.02em] tabular-nums",
          value.length > 13 ? "text-[24px]" : "text-[28px]",
        )}
      >
        {value}
      </p>
      <p className={cn("text-[12px]", hero ? "text-admin-on-charcoal/65" : "text-admin-muted")}>{note}</p>
    </div>
  );
}
