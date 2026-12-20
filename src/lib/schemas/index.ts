import { z } from "zod";
import { ORDER_STATUSES, TRACKING_STEPS } from "@/lib/types";

export const serviceCategorySchema = z.enum(["kiloan", "satuan", "ekspres"]);
export const serviceUnitSchema = z.enum(["kg", "pcs"]);

export const serviceInputSchema = z.object({
  name: z.string().trim().min(2, "Nama layanan minimal 2 karakter").max(80),
  description: z.string().trim().max(240).default(""),
  category: serviceCategorySchema,
  price_per_unit: z.coerce
    .number()
    .int("Harga harus bilangan bulat rupiah")
    .min(1000, "Harga minimal Rp 1.000")
    .max(5_000_000, "Harga terlalu besar"),
  unit: serviceUnitSchema,
  duration_hours: z.coerce.number().int().min(1, "Durasi minimal 1 jam").max(240),
  is_active: z.boolean().default(true),
  is_popular: z.boolean().default(false),
});

export const serviceUpdateSchema = serviceInputSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: "Tidak ada perubahan yang dikirim" },
);

export type ServiceInput = z.infer<typeof serviceInputSchema>;
export type ServiceUpdateInput = z.infer<typeof serviceUpdateSchema>;

export const orderStatusSchema = z.enum(ORDER_STATUSES);
export const paymentMethodSchema = z.enum(["COD", "QRIS"]);
export const paymentStatusSchema = z.enum(["unpaid", "paid", "expired"]);

export const orderListQuerySchema = z.object({
  search: z.string().trim().max(80).optional().default(""),
  status: z.enum(["all", ...ORDER_STATUSES]).optional().default("all"),
  payment: z.enum(["all", "COD", "QRIS"]).optional().default("all"),
  paymentStatus: z.enum(["all", "unpaid", "paid", "expired"]).optional().default("all"),
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(5).max(50).optional().default(10),
});

export type OrderListQuery = z.infer<typeof orderListQuerySchema>;

export const trackOrderQuerySchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^LND-\d{6}-\d{3,6}$/, "Format kode pesanan: LND-YYYYMM-000"),
});

export const trackableSteps = TRACKING_STEPS;

export const updateOrderSchema = z
  .object({
    order_status: orderStatusSchema.optional(),
    actual_qty: z.coerce
      .number()
      .positive("Berat/jumlah aktual harus lebih dari 0")
      .max(500, "Nilai terlalu besar")
      .optional(),
    courier_name: z.string().trim().max(80).optional(),
    note: z.string().trim().max(240).optional(),
  })
  .refine(
    (data) =>
      data.order_status !== undefined ||
      data.actual_qty !== undefined ||
      data.courier_name !== undefined,
    { message: "Tidak ada perubahan yang dikirim" },
  );

export type UpdateOrderInput = z.infer<typeof updateOrderSchema>;

export const qrisRequestSchema = z.object({
  order_id: z.string().uuid("ID pesanan tidak valid"),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Format email tidak valid"),
  password: z.string().min(6, "Password minimal 6 karakter"),
});

export type LoginInput = z.infer<typeof loginSchema>;
