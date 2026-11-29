import { z } from "zod";

export const createBookingSchema = z.object({
  serviceId: z.string().min(1, "Elige un servicio"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida"),
  startMin: z.coerce.number().int().min(0).max(24 * 60),
  guestName: z.string().trim().max(60).optional(),
  guestPhone: z.string().trim().max(15).optional(),
  note: z.string().trim().max(200).optional(),
});

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^9\d{8}$/, "Celular peruano de 9 dígitos (empieza con 9)");
