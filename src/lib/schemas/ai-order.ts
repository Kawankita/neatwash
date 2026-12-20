import { z } from "zod";

/**
 * Structured order draft returned by Gemini when (and only when) the customer
 * has explicitly confirmed every required field.
 */
export const aiOrderSchema = z.object({
  nama: z.string().trim().min(2).max(80),
  no_hp: z
    .string()
    .trim()
    .regex(/^(\+?62|0)8[1-9][0-9]{6,11}$/, "Nomor WhatsApp tidak valid"),
  alamat: z.string().trim().min(10, "Alamat terlalu singkat").max(300),
  service_id: z.string().trim().min(1),
  estimated_qty: z.coerce.number().positive().max(500),
  pickup_schedule: z
    .string()
    .trim()
    .min(4)
    .max(120)
    .describe("Jadwal jemput dalam bahasa natural, contoh: 2026-12-20 10:00 WIB"),
  payment_method: z.enum(["COD", "QRIS"]),
  notes: z.string().trim().max(300).optional().default(""),
  confirmed: z.literal(true),
});

export type AiOrderDraft = z.infer<typeof aiOrderSchema>;

/**
 * Shape Gemini must return for every turn. When the order is not ready yet,
 * `order` is null and `reply` carries the next conversational response.
 */
export const aiTurnSchema = z.object({
  reply: z.string().trim().min(1).max(1200),
  order: aiOrderSchema.nullable().default(null),
});

export type AiTurn = z.infer<typeof aiTurnSchema>;

export const aiTurnJsonSchema = {
  type: "object",
  properties: {
    reply: { type: "string" },
    order: {
      type: ["object", "null"],
      properties: {
        nama: { type: "string" },
        no_hp: { type: "string" },
        alamat: { type: "string" },
        service_id: { type: "string" },
        estimated_qty: { type: "number" },
        pickup_schedule: { type: "string" },
        payment_method: { type: "string", enum: ["COD", "QRIS"] },
        notes: { type: "string" },
        confirmed: { type: "boolean" },
      },
      required: [
        "nama",
        "no_hp",
        "alamat",
        "service_id",
        "estimated_qty",
        "pickup_schedule",
        "payment_method",
        "confirmed",
      ],
    },
  },
  required: ["reply", "order"],
} as const;
