import { describe, it, expect, beforeEach, afterAll } from "vitest";
import request from "supertest";
import bcrypt from "bcrypt";
import { DateTime } from "luxon";
import { app } from "../app";
import { prisma } from "../prisma";

const TZ = "America/Argentina/Cordoba";
let token: string;
let courtId: string;
let adminId: string;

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

beforeEach(async () => {
  await clean();
  const passwordHash = await bcrypt.hash("password123", 10);
  await prisma.user.create({
    data: { name: "Ana", email: "ana@padel.test", passwordHash },
  });
  const admin = await prisma.user.create({
    data: { name: "Admin", email: "admin@padel.test", passwordHash, role: "admin" },
  });
  adminId = admin.id;
  await prisma.settings.create({
    data: {
      id: 1,
      openingTime: new Date("1970-01-01T08:00:00Z"),
      closingTime: new Date("1970-01-01T23:00:00Z"),
    },
  });
  const court = await prisma.court.create({
    data: { name: "Cancha 1", priceCents: 800000 },
  });
  courtId = court.id;
  const res = await request(app)
    .post("/auth/login")
    .send({ email: "ana@padel.test", password: "password123" });
  token = res.body.token;
});

afterAll(async () => {
  await clean();
  await prisma.$disconnect();
});

const book = (startAt: Date, id = courtId) =>
  request(app)
    .post("/bookings")
    .set("Authorization", `Bearer ${token}`)
    .send({ courtId: id, startAt: startAt.toISOString() });

describe("POST /bookings (US-04)", () => {
  it("exige sesión", async () => {
    const res = await request(app)
      .post("/bookings")
      .send({ courtId, startAt: at(tomorrow(), "19:00").toISOString() });
    expect(res.status).toBe(401);
  });

  it("crea la reserva confirmada con el precio de la cancha", async () => {
    const res = await book(at(tomorrow(), "19:00"));
    expect(res.status).toBe(201);
    expect(res.body.status).toBe("confirmed");
    expect(res.body.priceCents).toBe(800000);
  });

  it("guarda el precio como copia: cambiar la cancha no altera la reserva", async () => {
    const res = await book(at(tomorrow(), "19:00"));
    await prisma.court.update({ where: { id: courtId }, data: { priceCents: 1 } });
    const saved = await prisma.booking.findUnique({ where: { id: res.body.id } });
    expect(saved!.priceCents).toBe(800000);
  });

  it("el segundo intento al mismo horario devuelve 409", async () => {
    await book(at(tomorrow(), "19:00"));
    const res = await book(at(tomorrow(), "19:00"));
    expect(res.status).toBe(409);
  });

  it("dos solicitudes simultáneas: una 201 y la otra 409", async () => {
    const start = at(tomorrow(), "20:00");
    const [a, b] = await Promise.all([book(start), book(start)]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    expect(await prisma.booking.count()).toBe(1);
  });

  it("rechaza reservar en el pasado", async () => {
    const yesterday = DateTime.now().setZone(TZ).minus({ days: 1 }).toFormat("yyyy-MM-dd");
    const res = await book(at(yesterday, "19:00"));
    expect(res.status).toBe(400);
  });

  it("rechaza reservar con más de 30 días de anticipación", async () => {
    const far = DateTime.now().setZone(TZ).plus({ days: 31 }).toFormat("yyyy-MM-dd");
    const res = await book(at(far, "19:00"));
    expect(res.status).toBe(400);
  });

  it("rechaza horarios fuera del horario de atención o fuera de grilla", async () => {
    const early = await book(at(tomorrow(), "05:00"));
    const late = await book(at(tomorrow(), "23:00"));
    const offGrid = await book(at(tomorrow(), "19:30"));
    expect(early.status).toBe(400);
    expect(late.status).toBe(400);
    expect(offGrid.status).toBe(400);
  });

  it("rechaza canchas inactivas o inexistentes con 404", async () => {
    await prisma.court.update({ where: { id: courtId }, data: { isActive: false } });
    const inactive = await book(at(tomorrow(), "19:00"));
    const missing = await book(
      at(tomorrow(), "19:00"),
      "00000000-0000-0000-0000-000000000000"
    );
    expect(inactive.status).toBe(404);
    expect(missing.status).toBe(404);
  });

  it("rechaza horarios bloqueados con 409", async () => {
    const date = tomorrow();
    await prisma.block.create({
      data: {
        courtId: null,
        startAt: at(date, "10:00"),
        endAt: at(date, "12:00"),
        createdById: adminId,
      },
    });
    const res = await book(at(date, "10:00"));
    expect(res.status).toBe(409);
  });

  it("valida el body", async () => {
    const res = await request(app)
      .post("/bookings")
      .set("Authorization", `Bearer ${token}`)
      .send({ courtId: "no-uuid", startAt: "ayer" });
    expect(res.status).toBe(400);
  });
});