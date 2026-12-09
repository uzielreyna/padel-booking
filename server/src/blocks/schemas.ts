import { z } from "zod";

export const createBlockSchema = z
  .object({
    courtId: z.string().uuid().nullable().optional(),
    startAt: z.string().datetime(),
    endAt: z.string().datetime(),
    reason: z.string().trim().max(200).optional(),
    cancelConflicting: z.boolean().optional(),
  })
  .refine((d) => new Date(d.endAt) > new Date(d.startAt), {
    message: "El fin debe ser posterior al inicio",
    path: ["endAt"],
  });