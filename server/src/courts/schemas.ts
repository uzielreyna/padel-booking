import { z } from "zod";

export const createCourtSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio"),
  priceCents: z.number().int().min(0, "El precio no puede ser negativo"),
});

export const updateCourtSchema = z
  .object({
    name: z.string().trim().min(1).optional(),
    priceCents: z.number().int().min(0).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Debe enviar al menos un campo",
  });