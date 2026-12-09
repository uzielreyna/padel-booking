import { z } from "zod";

export const createBookingSchema = z.object({
  courtId: z.string().uuid("courtId inválido"),
  startAt: z.string().datetime("startAt debe ser una fecha ISO válida"),
});