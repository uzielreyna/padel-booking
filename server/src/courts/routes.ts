import { Router } from "express";
import { Prisma } from "@prisma/client";
import { prisma } from "../prisma";
import { requireAuth, requireAdmin } from "../auth/middleware";
import { createCourtSchema, updateCourtSchema } from "./schemas";

export const courtsRouter = Router();

courtsRouter.use(requireAuth, requireAdmin);

courtsRouter.get("/", async (_req, res) => {
  const courts = await prisma.court.findMany({ orderBy: { name: "asc" } });
  res.json(courts);
});

courtsRouter.post("/", async (req, res) => {
  const parsed = createCourtSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: "Datos inválidos",
      details: parsed.error.flatten().fieldErrors,
    });
  }

  try {
    const court = await prisma.court.create({ data: parsed.data });
    return res.status(201).json(court);
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return res.status(409).json({ error: "Ya existe una cancha con ese nombre" });
    }
    throw e;
  }
});

courtsRouter.patch("/:id", async (req, res) => {
  const parsed = updateCourtSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: "Datos inválidos",
      details: parsed.error.flatten().fieldErrors,
    });
  }

  const id = req.params.id;
  const court = await prisma.court.findUnique({ where: { id } });
  if (!court) {
    return res.status(404).json({ error: "Cancha no encontrada" });
  }

  let warning: { futureBookings: number } | undefined;
  if (parsed.data.isActive === false && court.isActive) {
    const futureBookings = await prisma.booking.count({
      where: { courtId: id, status: "confirmed", startAt: { gt: new Date() } },
    });
    if (futureBookings > 0) warning = { futureBookings };
  }

  try {
    const updated = await prisma.court.update({ where: { id }, data: parsed.data });
    return res.json(warning ? { ...updated, warning } : updated);
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return res.status(409).json({ error: "Ya existe una cancha con ese nombre" });
    }
    throw e;
  }
});