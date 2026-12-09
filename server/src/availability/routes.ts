import { Router } from "express";
import { prisma } from "../prisma";
import { requireAuth } from "../auth/middleware";
import { isRangeAllowed } from "./slots";
import { getAvailability, MAX_DAYS_AHEAD } from "./service";

export const availabilityRouter = Router();

availabilityRouter.get("/", requireAuth, async (req, res) => {
  const date = String(req.query.date ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return res.status(400).json({ error: "Fecha inválida, use YYYY-MM-DD" });
  }

  const settings = await prisma.settings.findUnique({ where: { id: 1 } });
  if (!settings) {
    return res.status(404).json({ error: "Configuración no inicializada" });
  }

  if (!isRangeAllowed(date, settings.timezone, new Date(), MAX_DAYS_AHEAD)) {
    return res
      .status(400)
      .json({ error: `Solo se puede consultar desde hoy hasta ${MAX_DAYS_AHEAD} días adelante` });
  }

  const result = await getAvailability(date);
  return res.json(result);
});