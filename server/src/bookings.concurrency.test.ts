import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import { PrismaClient, Prisma } from "@prisma/client";

const prisma = new PrismaClient();

let userId: string;
let courtId: string;

beforeAll(async () => {
  await prisma.booking.deleteMany();
  await prisma.user.deleteMany();
  await prisma.court.deleteMany();

  const user = await prisma.user.create({
    data: { name: "Test", email: "test@padel.test", passwordHash: "x" },
  });
  const court = await prisma.court.create({
    data: { name: "Cancha Test", priceCents: 800000 },
  });
  userId = user.id;
  courtId = court.id;
});

beforeEach(async () => {
  await prisma.booking.deleteMany();
});

afterAll(async () => {
  await prisma.booking.deleteMany();
  await prisma.user.deleteMany();
  await prisma.court.deleteMany();
  await prisma.$disconnect();
});

const startAt = new Date("2026-12-10T22:00:00Z");

const book = () =>
  prisma.booking.create({
    data: { userId, courtId, startAt, priceCents: 800000 },
  });

describe("US-13: booking integrity", () => {
  it("con 2 solicitudes simultaneas al mismo horario, una gana y la otra falla con conflicto", async () => {
    const results = await Promise.allSettled([book(), book()]);

    const ok = results.filter((r) => r.status === "fulfilled");
    const failed = results.filter(
      (r): r is PromiseRejectedResult => r.status === "rejected"
    );

    expect(ok).toHaveLength(1);
    expect(failed).toHaveLength(1);
    expect(failed[0].reason).toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    expect(failed[0].reason.code).toBe("P2002");
  });

  it("con 10 solicitudes simultaneas, solo una entra", async () => {
    const results = await Promise.allSettled(Array.from({ length: 10 }, book));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await prisma.booking.count()).toBe(1);
  });

  it("una reserva cancelada libera el horario", async () => {
    const first = await book();
    await prisma.booking.update({
      where: { id: first.id },
      data: { status: "cancelled", cancelledAt: new Date() },
    });
    await expect(book()).resolves.toBeDefined();
  });
});