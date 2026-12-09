import { Router } from "express";
import { prisma } from "../prisma";
import { requireAuth, requireAdmin } from "../auth/middleware";
import { updateSettingsSchema } from "./schemas";

export const settingsRouter = Router();

settingsRouter.use(requireAuth, requireAdmin);

function toHHMM(date: Date): string {
  return date.toISOString().slice(11, 16);
}

function toDto(s: {
  openingTime: Date;
  closingTime: Date;
  slotMinutes: number;
  timezone: string;
}) {
  return {
    openingTime: toHHMM(s.openingTime),
    closingTime: toHHMM(s.closingTime),
    slotMinutes: s.slotMinutes,
    timezone: s.timezone,
  };
}

settingsRouter.get("/", async (_req, res) => {
  const settings = await prisma.settings.findUnique({ where: { id: 1 } });
  if (!settings) {
    return res.status(404).json({ error: "Configuración no inicializada" });
  }
  res.json(toDto(settings));
});

settingsRouter.put("/", async (req, res) => {
  const parsed = updateSettingsSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: "Datos inválidos",
      details: parsed.error.flatten().fieldErrors,
    });
  }

  const openingTime = new Date(`1970-01-01T${parsed.data.openingTime}:00Z`);
  const closingTime = new Date(`1970-01-01T${parsed.data.closingTime}:00Z`);

  const settings = await prisma.settings.upsert({
    where: { id: 1 },
    update: { openingTime, closingTime },
    create: { id: 1, openingTime, closingTime },
  });
  res.json(toDto(settings));
});