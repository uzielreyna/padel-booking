import { z } from "zod";

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

export const updateSettingsSchema = z
  .object({
    openingTime: z.string().regex(timeRegex, "Formato HH:MM"),
    closingTime: z.string().regex(timeRegex, "Formato HH:MM"),
  })
  .refine((d) => d.closingTime > d.openingTime, {
    message: "El cierre debe ser posterior a la apertura",
    path: ["closingTime"],
  });