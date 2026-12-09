import { describe, it, expect, beforeEach, afterAll } from "vitest";
import request from "supertest";
import bcrypt from "bcrypt";
import { DateTime } from "luxon";
import { app } from "../app";
import { prisma } from "../prisma";

const TZ = "America/Argentina/Cordoba";
let adminToken: string;
let clientToken: string;
let anaId: string;
let court1: string;
let court2: string;

const tomorrow = () =>
  DateTime.now().setZone(TZ).plus({ days: 1 }).toFormat("yyyy-MM-dd");
const at = (date: string, time: string) =>
  DateTime.fromISO(`${date}T${time}`, { zone: TZ }).toJSDate();

async function clean() {
  await prisma.booking.deleteMany();
  await prisma.block.deleteMany();
  await prisma.court.deleteMany();
  await prisma.user.deleteMany();
  await prisma.settings.deleteMany();
}

async function login(email: string) {
  const res = await request(app)
    .post("/auth/login")
    .send({ email, password: "password123" });
  return res.body.token as string;
}

beforeEach(async () => {
  await clean();
  const passwordHash = await bcrypt.hash("password123", 10);
  await prisma.user.create({
    data: { name: "Admin", email: "admin@padel.test", passwordHash, role: "admin" },
  });
  const ana = await prisma.user.create({
    data: { name: "Ana", email: "ana@padel.test", passwordHash },
  });
  anaId = ana.id;
  await prisma.settings.create({
    data: {
      id: 1,
      openingTime: new Date("1970-01-01T08:00:00Z"),
      closingTime: new Date("1970-01-01T23:00:00Z"),
    },
  });
  court1 = (await prisma.court.create({ data: { name: "Cancha 1", priceCents: 800000 } })).id;
  court2 = (await prisma.court.create({ data: { name: "Cancha 2", priceCents: 800000 } })).id;
  adminToken = await login("admin@padel.test");
  clientToken = await login("ana@padel.test");
});

afterAll(async () => {
  await clean();
  await prisma.$disconnect();
});

const asAdmin = () => ({ Authorization: `Bearer ${adminToken}` });

const postBlock = (body: object) =>
  request(app).post("/admin/blocks").set(asAdmin()).send(body);

const mk = (courtId: string, startAt: Date) =>
  prisma.booking.create({
    data: { userId: anaId, courtId, startAt, priceCents: 800000 },
  });

describe("Blocks (US-09)", () => {
  it("un cliente recibe 403 y sin sesión 401", async () => {
    const client = await request(app)
      .get("/admin/blocks")
      .set("Authorization", `Bearer ${clientToken}`);
    const anon = await request(app).get("/admin/blocks");
    expect(client.status).toBe(403);
    expect(anon.status).toBe(401);
  });

  it("crea un bloqueo de todas las canchas y lo elimina", async () => {
    const date = tomorrow();
    const res = await postBlock({
      startAt: at(date, "10:00").toISOString(),
      endAt: at(date, "12:00").toISOString(),
      reason: "Lluvia",
    });
    expect(res.status).toBe(201);
    expect(res.body.courtId).toBeNull();

    const del = await request(app)
      .delete(`/admin/blocks/${res.body.id}`)
      .set(asAdmin());
    expect(del.status).toBe(204);
    expect(await prisma.block.count()).toBe(0);
  });

  it("rechaza un fin anterior al inicio", async () => {
    const date = tomorrow();
    const res = await postBlock({
      startAt: at(date, "12:00").toISOString(),
      endAt: at(date, "10:00").toISOString(),
    });
    expect(res.status).toBe(400);
  });

  it("con reservas en la franja devuelve 409 con la lista y no crea el bloqueo", async () => {
    const date = tomorrow();
    await mk(court1, at(date, "10:00"));
    const res = await postBlock({
      startAt: at(date, "10:00").toISOString(),
      endAt: at(date, "12:00").toISOString(),
    });
    expect(res.status).toBe(409);
    expect(res.body.conflicts).toHaveLength(1);
    expect(res.body.conflicts[0].customer.name).toBe("Ana");
    expect(await prisma.block.count()).toBe(0);
    expect(await prisma.booking.count({ where: { status: "confirmed" } })).toBe(1);
  });

  it("con cancelConflicting crea el bloqueo y cancela las reservas", async () => {
    const date = tomorrow();
    await mk(court1, at(date, "10:00"));
    await mk(court2, at(date, "11:00"));
    const res = await postBlock({
      startAt: at(date, "10:00").toISOString(),
      endAt: at(date, "12:00").toISOString(),
      cancelConflicting: true,
    });
    expect(res.status).toBe(201);
    expect(res.body.cancelledBookings).toBe(2);
    expect(await prisma.booking.count({ where: { status: "confirmed" } })).toBe(0);
  });

  it("un bloqueo de una cancha no toca las reservas de la otra", async () => {
    const date = tomorrow();
    await mk(court2, at(date, "10:00"));
    const res = await postBlock({
      courtId: court1,
      startAt: at(date, "10:00").toISOString(),
      endAt: at(date, "12:00").toISOString(),
    });
    expect(res.status).toBe(201);
    expect(await prisma.booking.count({ where: { status: "confirmed" } })).toBe(1);
  });

  it("una reserva que termina justo cuando empieza el bloqueo no es conflicto", async () => {
    const date = tomorrow();
    await mk(court1, at(date, "09:00"));
    const res = await postBlock({
      startAt: at(date, "10:00").toISOString(),
      endAt: at(date, "12:00").toISOString(),
    });
    expect(res.status).toBe(201);
  });

  it("devuelve 404 para cancha inexistente y para bloqueos inexistentes", async () => {
    const date = tomorrow();
    const noCourt = await postBlock({
      courtId: "00000000-0000-0000-0000-000000000000",
      startAt: at(date, "10:00").toISOString(),
      endAt: at(date, "12:00").toISOString(),
    });
    const noBlock = await request(app)
      .delete("/admin/blocks/00000000-0000-0000-0000-000000000000")
      .set(asAdmin());
    const badId = await request(app).delete("/admin/blocks/xxx").set(asAdmin());
    expect(noCourt.status).toBe(404);
    expect(noBlock.status).toBe(404);
    expect(badId.status).toBe(404);
  });

  it("el bloqueo creado aparece como 'blocked' en la disponibilidad", async () => {
    const date = tomorrow();
    await postBlock({
      startAt: at(date, "10:00").toISOString(),
      endAt: at(date, "11:00").toISOString(),
    });
    const res = await request(app)
      .get(`/availability?date=${date}`)
      .set("Authorization", `Bearer ${clientToken}`);
    const iso = at(date, "10:00").toISOString();
    for (const court of res.body.courts) {
      const slot = court.slots.find((s: { startAt: string }) => s.startAt === iso);
      expect(slot.status).toBe("blocked");
    }
  });
});