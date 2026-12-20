"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  AlertCircle,
  BedDouble,
  Clock3,
  Footprints,
  Layers,
  LoaderCircle,
  Pencil,
  Plus,
  Shirt,
  Sparkles,
  Star,
  Trash2,
  WashingMachine,
  Zap,
} from "lucide-react";
import type { Service, ServiceCategory, ServiceUnit } from "@/lib/types";
import { SERVICE_CATEGORY_LABEL, cn, formatNumber, formatRupiah } from "@/lib/utils";
import { Dialog } from "@/components/admin/Dialog";

const serviceFormSchema = z.object({
  name: z.string().trim().min(2, "Nama layanan minimal 2 karakter").max(80, "Nama maksimal 80 karakter"),
  description: z.string().trim().max(240, "Deskripsi maksimal 240 karakter"),
  category: z.enum(["kiloan", "satuan", "ekspres"]),
  price: z
    .string()
    .trim()
    .min(1, "Harga wajib diisi")
    .regex(/^\d+$/, "Harga hanya boleh angka")
    .refine((value) => Number(value) >= 1000, "Harga minimal Rp 1.000")
    .refine((value) => Number(value) <= 5_000_000, "Harga maksimal Rp 5.000.000"),
  unit: z.enum(["kg", "pcs"]),
  duration: z
    .string()
    .trim()
    .regex(/^\d+$/, "Durasi hanya boleh angka")
    .refine((value) => Number(value) >= 1 && Number(value) <= 240, "Durasi 1–240 jam"),
  is_active: z.boolean(),
  is_popular: z.boolean(),
});

type ServiceFormValues = z.infer<typeof serviceFormSchema>;

const EMPTY_FORM: ServiceFormValues = {
  name: "",
  description: "",
  category: "kiloan",
  price: "",
  unit: "kg",
  duration: "48",
  is_active: true,
  is_popular: false,
};

function serviceIcon(service: Pick<Service, "name" | "category">) {
  const lower = service.name.toLowerCase();
  if (lower.includes("bedcover") || lower.includes("selimut")) return BedDouble;
  if (lower.includes("karpet")) return Layers;
  if (lower.includes("sepatu")) return Footprints;
  if (lower.includes("setrika")) return Shirt;
  if (service.category === "ekspres") return Zap;
  if (service.category === "kiloan") return WashingMachine;
  return Sparkles;
}

function durationLabel(hours: number) {
  if (hours < 24) return `${hours} jam`;
  const days = Math.round((hours / 24) * 10) / 10;
  return `${String(days).replace(".", ",")} hari`;
}

export function ServicesClient({ initialServices, initialCreateOpen = false }: { initialServices: Service[]; initialCreateOpen?: boolean }) {
  const router = useRouter();
  const [services, setServices] = useState<Service[]>(initialServices);
  const [modalOpen, setModalOpen] = useState(initialCreateOpen);
  const [editing, setEditing] = useState<Service | null>(null);
  const [deleting, setDeleting] = useState<Service | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    setServices(initialServices);
  }, [initialServices]);

  const activeCount = services.filter((service) => service.is_active).length;

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (service: Service) => {
    setEditing(service);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditing(null);
  };

  const notify = (type: "success" | "error", text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => {
      setFeedback((current) => (current && current.text === text ? null : current));
    }, 4000);
  };

  const toggleActive = async (service: Service) => {
    setBusyId(service.id);
    setPageError(null);
    try {
      const response = await fetch(`/api/admin/services/${service.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !service.is_active }),
      });
      const payload = (await response.json().catch(() => null)) as { data?: Service; error?: string } | null;
      if (!response.ok || !payload?.data) {
        setPageError(payload?.error ?? "Gagal memperbarui status layanan.");
        return;
      }
      const updated = payload.data;
      setServices((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      notify("success", `${updated.name} ${updated.is_active ? "diaktifkan dan tampil di landing page." : "dinonaktifkan dari landing page."}`);
      router.refresh();
    } catch {
      setPageError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    setPageError(null);
    try {
      const response = await fetch(`/api/admin/services/${deleting.id}`, { method: "DELETE" });
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setPageError(payload?.error ?? "Gagal menghapus layanan.");
        setDeleting(null);
        return;
      }
      const name = deleting.name;
      setServices((current) => current.filter((item) => item.id !== deleting.id));
      setDeleting(null);
      notify("success", `${name} dihapus dari katalog.`);
      router.refresh();
    } catch {
      setPageError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setDeleteBusy(false);
    }
  };

  const onSaved = (service: Service, mode: "create" | "edit") => {
    setServices((current) => {
      const exists = current.some((item) => item.id === service.id);
      return exists ? current.map((item) => (item.id === service.id ? service : item)) : [...current, service];
    });
    closeModal();
    notify("success", mode === "create" ? `${service.name} berhasil ditambahkan.` : `${service.name} berhasil diperbarui.`);
    router.refresh();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-[26px] font-bold leading-tight tracking-[-0.02em] text-admin-ink sm:text-[30px]">
            Layanan
          </h1>
          <p className="mt-1 text-[13px] text-admin-muted">
            Katalog layanan tersinkron ke landing page, kalkulator estimasi, dan asisten AI WhatsApp.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex min-h-11 items-center rounded-full border border-admin-border bg-admin-surface px-4 text-[12px] font-medium text-admin-ink-2">
            <span className="font-bold text-admin-ink">{activeCount}</span>
            <span className="ml-1">aktif · {services.length} total</span>
          </span>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#F45D22] px-5 text-[13px] font-semibold text-white shadow-[0_12px_24px_-14px_rgba(244,93,34,0.9)] transition-all hover:brightness-95 active:scale-[0.99]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tambah Layanan
          </button>
        </div>
      </div>

      {feedback ? (
        <div
          role="status"
          className={cn(
            "flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-[13px]",
            feedback.type === "success"
              ? "border-admin-success/25 bg-admin-success/10 text-admin-success"
              : "border-admin-danger/25 bg-admin-danger/10 text-admin-danger",
          )}
        >
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{feedback.text}</span>
        </div>
      ) : null}

      {pageError ? (
        <div role="alert" className="flex items-start gap-2.5 rounded-2xl border border-admin-danger/25 bg-admin-danger/10 px-4 py-3 text-[13px] text-admin-danger">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{pageError}</span>
        </div>
      ) : null}

      {services.length === 0 ? (
        <div className="admin-card flex flex-col items-center gap-2.5 px-5 py-16 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-admin-subtle text-admin-muted">
            <WashingMachine className="h-6 w-6" aria-hidden="true" />
          </span>
          <h2 className="font-display text-[17px] font-semibold text-admin-ink">Katalog layanan masih kosong</h2>
          <p className="max-w-sm text-[13px] leading-relaxed text-admin-muted">
            Tambahkan layanan pertama agar pelanggan bisa melihat harga dan memesan lewat WhatsApp.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-full bg-admin-charcoal px-5 text-[13px] font-semibold text-admin-on-charcoal"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tambah Layanan
          </button>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {services.map((service) => {
            const Icon = serviceIcon(service);
            const busy = busyId === service.id;
            return (
              <li
                key={service.id}
                className={cn(
                  "admin-card flex flex-col p-5 transition-all sm:p-6",
                  !service.is_active && "border-dashed bg-admin-subtle/50",
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <span
                    className={cn(
                      "flex h-11 w-11 items-center justify-center rounded-2xl",
                      service.is_active
                        ? "bg-[#FFE9DF] text-[#C2410C] dark:bg-[#F45D22]/15 dark:text-[#FF9A6C]"
                        : "bg-admin-subtle text-admin-muted",
                    )}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    {service.is_popular ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-admin-warning/10 px-2.5 py-1 text-[11px] font-semibold text-admin-warning">
                        <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                        Populer
                      </span>
                    ) : null}
                    <span className="rounded-full bg-admin-subtle px-2.5 py-1 text-[11px] font-semibold text-admin-ink-2">
                      {SERVICE_CATEGORY_LABEL[service.category]}
                    </span>
                  </div>
                </div>

                <h2 className={cn("mt-4 font-display text-[18px] font-bold leading-snug", service.is_active ? "text-admin-ink" : "text-admin-muted")}>
                  {service.name}
                </h2>
                <p className="mt-1.5 line-clamp-2 min-h-[40px] text-[13px] leading-relaxed text-admin-muted">
                  {service.description || "Belum ada deskripsi layanan."}
                </p>

                <div className="mt-4 flex items-end justify-between gap-3">
                  <p className={cn("font-display text-[24px] font-bold leading-none tabular-nums", service.is_active ? "text-admin-ink" : "text-admin-muted")}>
                    {formatRupiah(service.price_per_unit)}
                    <span className="ml-1 text-[13px] font-medium text-admin-muted">/{service.unit}</span>
                  </p>
                  <span className="inline-flex items-center gap-1.5 text-[12px] text-admin-muted">
                    <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                    {durationLabel(service.duration_hours)}
                  </span>
                </div>

                <div className="mt-5 flex items-center justify-between gap-3 border-t border-admin-border pt-4">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={service.is_active}
                    aria-label={`${service.is_active ? "Nonaktifkan" : "Aktifkan"} ${service.name}`}
                    disabled={busy}
                    onClick={() => toggleActive(service)}
                    className="inline-flex min-h-10 items-center gap-2.5 rounded-full text-[12px] font-semibold text-admin-ink-2 disabled:opacity-60"
                  >
                    <span
                      className={cn(
                        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors",
                        service.is_active ? "bg-admin-success" : "bg-admin-border",
                      )}
                    >
                      <span
                        className={cn(
                          "inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform",
                          service.is_active ? "translate-x-[22px]" : "translate-x-0.5",
                        )}
                      />
                    </span>
                    {busy ? "Menyimpan…" : service.is_active ? "Aktif" : "Nonaktif"}
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(service)}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-admin-border bg-admin-surface px-3.5 text-[12px] font-semibold text-admin-ink transition-colors hover:bg-admin-subtle"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleting(service)}
                      aria-label={`Hapus ${service.name}`}
                      title="Hapus layanan"
                      className="flex h-10 w-10 items-center justify-center rounded-full border border-admin-border bg-admin-surface text-admin-muted transition-colors hover:border-admin-danger/40 hover:text-admin-danger"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <p className="text-[12px] leading-relaxed text-admin-muted">
        Tips: layanan yang dinonaktifkan tetap tersimpan untuk riwayat pesanan, tetapi tidak muncul di landing page
        maupun daftar harga asisten AI. Harga satuan ditampilkan dalam Rupiah tanpa desimal.
      </p>

      <ServiceFormDialog
        open={modalOpen}
        editing={editing}
        onClose={closeModal}
        onSaved={onSaved}
      />

      <Dialog
        open={Boolean(deleting)}
        onClose={() => (deleteBusy ? undefined : setDeleting(null))}
        title="Hapus layanan?"
        description={
          deleting
            ? `${deleting.name} akan dihapus permanen dari katalog. Layanan yang sudah memiliki riwayat pesanan tidak dapat dihapus.`
            : undefined
        }
        size="sm"
      >
        <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => setDeleting(null)}
            disabled={deleteBusy}
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-admin-border bg-admin-surface px-5 text-[13px] font-semibold text-admin-ink transition-colors hover:bg-admin-subtle disabled:opacity-60"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={confirmDelete}
            disabled={deleteBusy}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-admin-danger px-5 text-[13px] font-semibold text-white transition-colors hover:brightness-95 disabled:opacity-60"
          >
            {deleteBusy ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Trash2 className="h-4 w-4" aria-hidden="true" />}
            {deleteBusy ? "Menghapus…" : "Hapus Layanan"}
          </button>
        </div>
      </Dialog>
    </div>
  );
}

function ServiceFormDialog({
  open,
  editing,
  onClose,
  onSaved,
}: {
  open: boolean;
  editing: Service | null;
  onClose: () => void;
  onSaved: (service: Service, mode: "create" | "edit") => void;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ServiceFormValues>({
    resolver: zodResolver(serviceFormSchema),
    defaultValues: EMPTY_FORM,
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    if (editing) {
      reset({
        name: editing.name,
        description: editing.description ?? "",
        category: editing.category,
        price: String(editing.price_per_unit),
        unit: editing.unit,
        duration: String(editing.duration_hours),
        is_active: editing.is_active,
        is_popular: editing.is_popular,
      });
    } else {
      reset(EMPTY_FORM);
    }
  }, [open, editing, reset]);

  const unit = watch("unit");
  const isActive = watch("is_active");
  const isPopular = watch("is_popular");
  const pricePreview = Number(watch("price"));

  const onSubmit = async (values: ServiceFormValues) => {
    setServerError(null);
    const payload = {
      name: values.name,
      description: values.description,
      category: values.category as ServiceCategory,
      price_per_unit: Number(values.price),
      unit: values.unit as ServiceUnit,
      duration_hours: Number(values.duration),
      is_active: values.is_active,
      is_popular: values.is_popular,
    };
    try {
      const response = await fetch(editing ? `/api/admin/services/${editing.id}` : "/api/admin/services", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = (await response.json().catch(() => null)) as { data?: Service; error?: string } | null;
      if (!response.ok || !result?.data) {
        setServerError(result?.error ?? "Gagal menyimpan layanan. Coba lagi.");
        return;
      }
      onSaved(result.data, editing ? "edit" : "create");
    } catch {
      setServerError("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
    }
  };

  const inputClass =
    "h-11 w-full rounded-2xl border border-admin-border bg-admin-subtle px-3.5 text-[13px] text-admin-ink placeholder:text-admin-muted transition-colors focus:border-[#F45D22] focus:bg-admin-surface focus:outline-none focus:ring-2 focus:ring-[#F45D22]/20 aria-[invalid=true]:border-admin-danger";
  const labelClass = "text-[12px] font-semibold text-admin-ink-2";
  const errorClass = "mt-1.5 text-[12px] font-medium text-admin-danger";

  return (
    <Dialog
      open={open}
      onClose={() => {
        if (!isSubmitting) onClose();
      }}
      title={editing ? "Edit layanan" : "Tambah layanan baru"}
      description={
        editing
          ? "Perbarui detail layanan. Perubahan langsung tampil di landing page dan asisten AI."
          : "Lengkapi detail layanan. Layanan aktif langsung muncul di landing page, kalkulator, dan AI WhatsApp."
      }
      size="lg"
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        {serverError ? (
          <div role="alert" className="flex items-start gap-2.5 rounded-2xl border border-admin-danger/25 bg-admin-danger/10 px-4 py-3 text-[13px] text-admin-danger">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{serverError}</span>
          </div>
        ) : null}

        <div>
          <label htmlFor="service-name" className={labelClass}>
            Nama layanan
          </label>
          <input
            id="service-name"
            type="text"
            maxLength={80}
            placeholder="Contoh: Cuci Kering Lipat"
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? "service-name-error" : undefined}
            {...register("name")}
            className={cn(inputClass, "mt-1.5")}
          />
          {errors.name ? (
            <p id="service-name-error" className={errorClass}>
              {errors.name.message}
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="service-description" className={labelClass}>
            Deskripsi singkat
          </label>
          <textarea
            id="service-description"
            rows={2}
            maxLength={240}
            placeholder="Jelaskan keunggulan singkat layanan (maks. 240 karakter)"
            aria-invalid={errors.description ? true : undefined}
            {...register("description")}
            className={cn(inputClass, "mt-1.5 h-auto min-h-[76px] resize-y py-2.5 leading-relaxed")}
          />
          {errors.description ? <p className={errorClass}>{errors.description.message}</p> : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="service-category" className={labelClass}>
              Kategori
            </label>
            <select
              id="service-category"
              {...register("category")}
              aria-invalid={errors.category ? true : undefined}
              className={cn(inputClass, "mt-1.5")}
            >
              <option value="kiloan">Kiloan (per kg)</option>
              <option value="ekspres">Ekspres (kilat)</option>
              <option value="satuan">Satuan (per potong)</option>
            </select>
            {errors.category ? <p className={errorClass}>{errors.category.message}</p> : null}
          </div>

          <div>
            <span className={labelClass}>Satuan</span>
            <div className="mt-1.5 grid grid-cols-2 gap-2" role="group" aria-label="Satuan layanan">
              {(["kg", "pcs"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setValue("unit", option, { shouldValidate: true })}
                  aria-pressed={unit === option}
                  className={cn(
                    "h-11 rounded-2xl border text-[13px] font-semibold transition-colors",
                    unit === option
                      ? "border-[#F45D22] bg-[#FFE9DF] text-[#C2410C] dark:bg-[#F45D22]/15 dark:text-[#FF9A6C]"
                      : "border-admin-border bg-admin-subtle text-admin-ink-2 hover:text-admin-ink",
                  )}
                >
                  per {option === "kg" ? "kg" : "pcs"}
                </button>
              ))}
            </div>
            {errors.unit ? <p className={errorClass}>{errors.unit.message}</p> : null}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="service-price" className={labelClass}>
              Harga (Rp) per {unit === "kg" ? "kg" : "pcs"}
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[13px] font-semibold text-admin-muted">
                Rp
              </span>
              <input
                id="service-price"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="15000"
                aria-invalid={errors.price ? true : undefined}
                aria-describedby={errors.price ? "service-price-error" : "service-price-hint"}
                {...register("price")}
                className={cn(inputClass, "pl-10 tabular-nums")}
              />
            </div>
            {errors.price ? (
              <p id="service-price-error" className={errorClass}>
                {errors.price.message}
              </p>
            ) : (
              <p id="service-price-hint" className="mt-1.5 text-[12px] text-admin-muted">
                {Number.isFinite(pricePreview) && pricePreview >= 1000
                  ? `Tampil sebagai ${formatRupiah(pricePreview)}/${unit === "kg" ? "kg" : "pcs"}`
                  : "Masukkan angka tanpa titik atau koma."}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="service-duration" className={labelClass}>
              Estimasi selesai (jam)
            </label>
            <input
              id="service-duration"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="48"
              aria-invalid={errors.duration ? true : undefined}
              aria-describedby={errors.duration ? "service-duration-error" : "service-duration-hint"}
              {...register("duration")}
              className={cn(inputClass, "mt-1.5 tabular-nums")}
            />
            {errors.duration ? (
              <p id="service-duration-error" className={errorClass}>
                {errors.duration.message}
              </p>
            ) : (
              <p id="service-duration-hint" className="mt-1.5 text-[12px] text-admin-muted">
                {Number(watch("duration")) > 0 ? `≈ ${durationLabel(Number(watch("duration")))} · ${formatNumber(Number(watch("duration")))} jam` : "1–240 jam."}
              </p>
            )}
          </div>
        </div>

        <div className="grid gap-3 rounded-2xl bg-admin-subtle p-3.5 sm:grid-cols-2">
          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-1.5">
            <input
              type="checkbox"
              {...register("is_active")}
              className="peer sr-only"
            />
            <span
              aria-hidden="true"
              className={cn(
                "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#F45D22] peer-focus-visible:ring-offset-2",
                isActive ? "bg-admin-success" : "bg-admin-border",
              )}
            >
              <span className={cn("inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform", isActive ? "translate-x-[22px]" : "translate-x-0.5")} />
            </span>
            <span>
              <span className="block text-[13px] font-semibold text-admin-ink">Tampilkan layanan</span>
              <span className="block text-[11px] text-admin-muted">Aktif di landing page &amp; AI</span>
            </span>
          </label>

          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-1.5">
            <input type="checkbox" {...register("is_popular")} className="peer sr-only" />
            <span
              aria-hidden="true"
              className={cn(
                "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#F45D22] peer-focus-visible:ring-offset-2",
                isPopular ? "bg-[#F45D22]" : "bg-admin-border",
              )}
            >
              <span className={cn("inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform", isPopular ? "translate-x-[22px]" : "translate-x-0.5")} />
            </span>
            <span>
              <span className="block text-[13px] font-semibold text-admin-ink">Tandai populer</span>
              <span className="block text-[11px] text-admin-muted">Jadi pilihan awal kalkulator</span>
            </span>
          </label>
        </div>

        <div className="mt-1 flex flex-col-reverse gap-2.5 border-t border-admin-border pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-admin-border bg-admin-surface px-5 text-[13px] font-semibold text-admin-ink transition-colors hover:bg-admin-subtle disabled:opacity-60"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#F45D22] px-6 text-[13px] font-semibold text-white shadow-[0_12px_24px_-14px_rgba(244,93,34,0.9)] transition-all hover:brightness-95 active:scale-[0.99] disabled:cursor-wait disabled:opacity-70"
          >
            {isSubmitting ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            {isSubmitting ? "Menyimpan…" : editing ? "Simpan Perubahan" : "Simpan Layanan"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
