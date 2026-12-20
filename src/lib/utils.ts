import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type {
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ServiceCategory,
  ServiceUnit,
} from "@/lib/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRupiah(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatCompactRupiah(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `Rp ${(value / 1_000_000_000).toFixed(1).replace(".", ",")} M`;
  if (abs >= 1_000_000) return `Rp ${(value / 1_000_000).toFixed(1).replace(".", ",")} jt`;
  if (abs >= 1_000) return `Rp ${(value / 1_000).toFixed(0)} rb`;
  return formatRupiah(value);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(value);
}

const WIB_TZ = "Asia/Jakarta";

export function formatDateTimeId(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: WIB_TZ,
  }).format(date) + " WIB";
}

export function formatShortDateTimeId(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return (
    new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: WIB_TZ,
    }).format(date) + " WIB"
  );
}

export function formatDateId(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: WIB_TZ,
  }).format(date);
}

export function toWibDateKey(value: Date | string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: WIB_TZ,
  }).format(date);
}

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending_confirmation: "Menunggu Konfirmasi",
  pickup_scheduled: "Dijadwalkan Jemput",
  picked_up: "Dijemput",
  weighed: "Ditimbang",
  awaiting_payment: "Menunggu Pembayaran",
  in_process: "Dicuci",
  delivering: "Diantar",
  completed: "Selesai",
  cancelled: "Dibatalkan",
};

export const ORDER_STATUS_SHORT_LABEL: Record<OrderStatus, string> = {
  pending_confirmation: "Menunggu Konfirmasi",
  pickup_scheduled: "Dijadwalkan",
  picked_up: "Dijemput",
  weighed: "Ditimbang",
  awaiting_payment: "Menunggu Bayar",
  in_process: "Dicuci",
  delivering: "Diantar",
  completed: "Selesai",
  cancelled: "Dibatalkan",
};

export const ORDER_STATUS_TONE: Record<
  OrderStatus,
  "danger" | "warning" | "info" | "success" | "neutral" | "primary"
> = {
  pending_confirmation: "danger",
  pickup_scheduled: "warning",
  picked_up: "warning",
  weighed: "info",
  awaiting_payment: "primary",
  in_process: "info",
  delivering: "info",
  completed: "success",
  cancelled: "neutral",
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  unpaid: "Belum Bayar",
  paid: "Lunas",
  expired: "Kedaluwarsa",
};

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  COD: "COD (Tunai)",
  QRIS: "QRIS",
};

export const SERVICE_CATEGORY_LABEL: Record<ServiceCategory, string> = {
  kiloan: "Kiloan",
  satuan: "Satuan",
  ekspres: "Ekspres",
};

export const SERVICE_UNIT_LABEL: Record<ServiceUnit, string> = {
  kg: "kg",
  pcs: "pcs",
};

export const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  pending_confirmation: "pickup_scheduled",
  pickup_scheduled: "picked_up",
  picked_up: "weighed",
  weighed: "in_process",
  awaiting_payment: "in_process",
  in_process: "delivering",
  delivering: "completed",
};

export function normalizePhoneNumber(input: string): string {
  const digits = input.replace(/\D/g, "");
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("62")) return digits;
  if (digits.startsWith("8")) return `62${digits}`;
  return digits;
}

export function displayPhoneNumber(input: string): string {
  const digits = input.replace(/\D/g, "");
  const local = digits.startsWith("62") ? `0${digits.slice(2)}` : digits;
  return local.replace(/(\d{4})(?=\d)/g, "$1-").replace(/-$/, "");
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}
