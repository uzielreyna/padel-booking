import { Router } from "express";
import { prisma } from "../prisma";
import { requireAuth, requireAdmin } from "../auth/middleware";
import { createBlockSchema } from "./schemas";

export const blocksRouter = Router();

blocksRouter.use(requireAuth, requireAdmin);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

blocksRouter.get("/", async (_req, res) => {
  const blocks = await prisma.block.findMany({
    where: { endAt: { gt: new Date() } },
    orderBy: { startAt: "asc" },
  });
  res.json(blocks);
});

blocksRouter.post("/", async (req, res) => {
  const parsed = createBlockSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: "Datos inválidos",
      details: parsed.error.flatten().fieldErrors,
    });
  }

  const { startAt, endAt, reason, cancelConflicting } = parsed.data;
  const courtId = parsed.data.courtId ?? null;
  const start = new Date(startAt);
  const end = new Date(endAt);

  if (courtId) {
    const court = await prisma.court.findUnique({ where: { id: courtId } });
    if (!court) return res.status(404).json({ error: "Cancha no encontrada" });
  }

  const conflicts = await prisma.booking.findMany({
    where: {
      status: "confirmed",
      ...(courtId ? { courtId } : {}),
      startAt: { gte: new Date(start.getTime() - 60 * 60 * 1000), lt: end },
    },
    include: {
      court: { select: { name: true } },
      user: { select: { name: true, email: true } },
    },
  });
  // una reserva dura 60 min: solapa si empieza antes del fin y termina después del inicio
  const overlapping = conflicts.filter(
    (b) => b.startAt < end && new Date(b.startAt.getTime() + 60 * 60 * 1000) > start
  );

  if (overlapping.length > 0 && !cancelConflicting) {
    return res.status(409).json({
      error: "Hay reservas en esa franja",
      conflicts: overlapping.map((b) => ({
        id: b.id,
        courtName: b.court.name,
        startAt: b.startAt.toISOString(),
        customer: { name: b.user.name, email: b.user.email },
      })),
    });
  }

  const now = new Date();
  const [block] = await prisma.$transaction([
    prisma.block.create({
      data: { courtId, startAt: start, endAt: end, reason, createdById: req.auth!.sub },
    }),
    ...overlapping.map((b) =>
      prisma.booking.update({
        where: { id: b.id },
        data: { status: "cancelled", cancelledAt: now, cancelledById: req.auth!.sub },
      })
    ),
  ]);

  return res
    .status(201)
    .json({ ...block, cancelledBookings: overlapping.length });
});

blocksRouter.delete("/:id", async (req, res) => {
  if (!UUID.test(req.params.id)) {
    return res.status(404).json({ error: "Bloqueo no encontrado" });
  }
  const block = await prisma.block.findUnique({ where: { id: req.params.id } });
  if (!block) return res.status(404).json({ error: "Bloqueo no encontrado" });
  await prisma.block.delete({ where: { id: block.id } });
  return res.status(204).send();
});