import { describe, it, expect, beforeEach, afterAll } from "vitest";
import request from "supertest";
import bcrypt from "bcrypt";
import { app } from "../app";
import { prisma } from "../prisma";
import { listMyBookings } from "./service";

let anaToken: string;
let beaToken: string;
let anaId: string;
let courtId: string;

const hours = (h: number) => new Date(Date.now() + h * 60 * 60 * 1000);

async function clean() {
  await prisma.booking.deleteMany();
  await prisma.court.deleteMany();
  await prisma.user.deleteMany();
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
  const ana = await prisma.user.create({
    data: { name: "Ana", email: "ana@padel.test", passwordHash },
  });
  await prisma.user.create({
    data: { name: "Bea", email: "bea@padel.test", passwordHash },
  });
  anaId = ana.id;
  const court = await prisma.court.create({
    data: { name: "Cancha 1", priceCents: 800000 },
  });
  courtId = court.id;
  anaToken = await login("ana@padel.test");
  beaToken = await login("bea@padel.test");
});

afterAll(async () => {
  await clean();
  await prisma.$disconnect();
});

const mk = (startAt: Date, status: "confirmed" | "cancelled" = "confirmed") =>
  prisma.booking.create({
    data: { userId: anaId, courtId, startAt, priceCents: 800000, status },
  });

const cancel = (id: string, token = anaToken) =>
  request(app).delete(`/bookings/${id}`).set("Authorization", `Bearer ${token}`);

describe("GET /bookings/mine (US-05)", () => {
  it("separa próximas de historial y ordena por fecha", async () => {
    await mk(hours(72));
    await mk(hours(48));
    await mk(hours(-48));
    await mk(hours(96), "cancelled");

    const res = await request(app)
      .get("/bookings/mine")
      .set("Authorization", `Bearer ${anaToken}`);

    expect(res.status).toBe(200);
    expect(res.body.upcoming).toHaveLength(2);
    expect(res.body.history).toHaveLength(2);
    const dates = res.body.upcoming.map((b: { startAt: string }) => b.startAt);
    expect(dates).toEqual([...dates].sort());
  });

  it("no muestra reservas de otras personas", async () => {
    await mk(hours(72));
    const res = await request(app)
      .get("/bookings/mine")
      .set("Authorization", `Bearer ${beaToken}`);
    expect(res.body.upcoming).toHaveLength(0);
  });

  it("marca como cancelable solo con 24 hs o más", async () => {
    await mk(hours(30));
    await mk(hours(10));
    const { upcoming } = await listMyBookings(anaId);
    expect(upcoming[0].cancellable).toBe(false);
    expect(upcoming[1].cancellable).toBe(true);
  });

  it("exige sesión", async () => {
    const res = await request(app).get("/bookings/mine");
    expect(res.status).toBe(401);
  });
});

describe("DELETE /bookings/:id (US-06)", () => {
  it("cancela con 24 hs o más y libera el horario", async () => {
    const b = await mk(hours(48));
    const res = await cancel(b.id);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("cancelled");
    expect(res.body.cancelledById).toBe(anaId);

    const again = await prisma.booking.create({
      data: { userId: anaId, courtId, startAt: b.startAt, priceCents: 800000 },
    });
    expect(again.id).toBeDefined();
  });

  it("rechaza cancelar con menos de 24 hs", async () => {
    const b = await mk(hours(10));
    const res = await cancel(b.id);
    expect(res.status).toBe(403);
    const saved = await prisma.booking.findUnique({ where: { id: b.id } });
    expect(saved!.status).toBe("confirmed");
  });

  it("no permite cancelar la reserva de otra persona", async () => {
    const b = await mk(hours(48));
    const res = await cancel(b.id, beaToken);
    expect(res.status).toBe(404);
    const saved = await prisma.booking.findUnique({ where: { id: b.id } });
    expect(saved!.status).toBe("confirmed");
  });

  it("cancelar dos veces devuelve 409", async () => {
    const b = await mk(hours(48));
    await cancel(b.id);
    const res = await cancel(b.id);
    expect(res.status).toBe(409);
  });

  it("un id inválido devuelve 404", async () => {
    const res = await cancel("no-es-un-id");
    expect(res.status).toBe(404);
  });

  it("exige sesión", async () => {
    const b = await mk(hours(48));
    const res = await request(app).delete(`/bookings/${b.id}`);
    expect(res.status).toBe(401);
  });
});