import { describe, it, expect, beforeEach, afterAll } from "vitest";
import request from "supertest";
import bcrypt from "bcrypt";
import { DateTime } from "luxon";
import { app } from "../app";
import { prisma } from "../prisma";

const TZ = "America/Argentina/Cordoba";
let adminToken: string;
let clientToken: string;
let adminId: string;
let anaId: string;
let courtId: string;

const day = (offset: number) =>
  DateTime.now().setZone(TZ).plus({ days: offset }).toFormat("yyyy-MM-dd");
const at = (date: string, time: string) =>
  DateTime.fromISO(`${date}T${time}`, { zone: TZ }).toJSDate();

async function clean() {
  await prisma.booking.deleteMany();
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
  const admin = await prisma.user.create({
    data: { name: "Admin", email: "admin@padel.test", passwordHash, role: "admin" },
  });
  const ana = await prisma.user.create({
    data: { name: "Ana", email: "ana@padel.test", passwordHash },
  });
  adminId = admin.id;
  anaId = ana.id;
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
  adminToken = await login("admin@padel.test");
  clientToken = await login("ana@padel.test");
});

afterAll(async () => {
  await clean();
  await prisma.$disconnect();
});

const mk = (startAt: Date, status: "confirmed" | "cancelled" = "confirmed") =>
  prisma.booking.create({
    data: { userId: anaId, courtId, startAt, priceCents: 800000, status },
  });

const asAdmin = () => ({ Authorization: `Bearer ${adminToken}` });

describe("GET /admin/bookings (US-10)", () => {
  it("un cliente recibe 403 y sin sesión 401", async () => {
    const client = await request(app)
      .get(`/admin/bookings?date=${day(1)}`)
      .set("Authorization", `Bearer ${clientToken}`);
    const anon = await request(app).get(`/admin/bookings?date=${day(1)}`);
    expect(client.status).toBe(403);
    expect(anon.status).toBe(401);
  });

  it("lista solo las reservas confirmadas de esa fecha, con el nombre del cliente", async () => {
    await mk(at(day(1), "19:00"));
    await mk(at(day(1), "10:00"));
    await mk(at(day(1), "12:00"), "cancelled");
    await mk(at(day(2), "19:00"));

    const res = await request(app)
      .get(`/admin/bookings?date=${day(1)}`)
      .set(asAdmin());

    expect(res.status).toBe(200);
    expect(res.body.bookings).toHaveLength(2);
    expect(res.body.bookings[0].customer.name).toBe("Ana");
    const dates = res.body.bookings.map((b: { startAt: string }) => b.startAt);
    expect(dates).toEqual([...dates].sort());
  });

  it("rechaza fechas mal formadas", async () => {
    const res = await request(app).get("/admin/bookings?date=basura").set(asAdmin());
    expect(res.status).toBe(400);
  });
});

describe("DELETE /admin/bookings/:id (US-11)", () => {
  it("cancela sin límite de 24 hs y registra al admin", async () => {
    const b = await mk(new Date(Date.now() + 2 * 60 * 60 * 1000));
    const res = await request(app).delete(`/admin/bookings/${b.id}`).set(asAdmin());
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("cancelled");
    expect(res.body.cancelledById).toBe(adminId);
  });

  it("un cliente no puede usar esta ruta", async () => {
    const b = await mk(new Date(Date.now() + 48 * 60 * 60 * 1000));
    const res = await request(app)
      .delete(`/admin/bookings/${b.id}`)
      .set("Authorization", `Bearer ${clientToken}`);
    expect(res.status).toBe(403);
    const saved = await prisma.booking.findUnique({ where: { id: b.id } });
    expect(saved!.status).toBe("confirmed");
  });

  it("devuelve 404 si no existe o el id es inválido, y 409 si ya estaba cancelada", async () => {
    const missing = await request(app)
      .delete("/admin/bookings/00000000-0000-0000-0000-000000000000")
      .set(asAdmin());
    const invalid = await request(app).delete("/admin/bookings/xxx").set(asAdmin());
    const b = await mk(new Date(Date.now() + 48 * 60 * 60 * 1000));
    await request(app).delete(`/admin/bookings/${b.id}`).set(asAdmin());
    const twice = await request(app).delete(`/admin/bookings/${b.id}`).set(asAdmin());
    expect(missing.status).toBe(404);
    expect(invalid.status).toBe(404);
    expect(twice.status).toBe(409);
  });
});