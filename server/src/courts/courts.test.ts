import { describe, it, expect, beforeEach, afterAll } from "vitest";
import request from "supertest";
import bcrypt from "bcrypt";
import { app } from "../app";
import { prisma } from "../prisma";

let adminToken: string;
let clientToken: string;

async function loginAs(email: string): Promise<string> {
  const res = await request(app)
    .post("/auth/login")
    .send({ email, password: "password123" });
  return res.body.token;
}

beforeEach(async () => {
  await prisma.booking.deleteMany();
  await prisma.court.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash("password123", 10);
  await prisma.user.create({
    data: { name: "Admin", email: "admin@padel.test", passwordHash, role: "admin" },
  });
  await prisma.user.create({
    data: { name: "Ana", email: "ana@padel.test", passwordHash },
  });

  adminToken = await loginAs("admin@padel.test");
  clientToken = await loginAs("ana@padel.test");
});

afterAll(async () => {
  await prisma.booking.deleteMany();
  await prisma.court.deleteMany();
  await prisma.user.deleteMany();
  await prisma.$disconnect();
});

const admin = () => ({ Authorization: `Bearer ${adminToken}` });

describe("Courts admin (US-07)", () => {
  it("un cliente recibe 403", async () => {
    const res = await request(app)
      .get("/admin/courts")
      .set("Authorization", `Bearer ${clientToken}`);
    expect(res.status).toBe(403);
  });

  it("sin sesión recibe 401", async () => {
    const res = await request(app).get("/admin/courts");
    expect(res.status).toBe(401);
  });

  it("el admin crea una cancha", async () => {
    const res = await request(app)
      .post("/admin/courts")
      .set(admin())
      .send({ name: "Cancha 1", priceCents: 800000 });
    expect(res.status).toBe(201);
    expect(res.body.isActive).toBe(true);
  });

  it("rechaza nombres repetidos con 409", async () => {
    const body = { name: "Cancha 1", priceCents: 800000 };
    await request(app).post("/admin/courts").set(admin()).send(body);
    const res = await request(app).post("/admin/courts").set(admin()).send(body);
    expect(res.status).toBe(409);
  });

  it("rechaza precios negativos y nombres vacíos", async () => {
    const negative = await request(app)
      .post("/admin/courts")
      .set(admin())
      .send({ name: "X", priceCents: -1 });
    const empty = await request(app)
      .post("/admin/courts")
      .set(admin())
      .send({ name: "  ", priceCents: 100 });
    expect(negative.status).toBe(400);
    expect(empty.status).toBe(400);
  });

  it("edita nombre y precio", async () => {
    const created = await request(app)
      .post("/admin/courts")
      .set(admin())
      .send({ name: "Cancha 1", priceCents: 800000 });
    const res = await request(app)
      .patch(`/admin/courts/${created.body.id}`)
      .set(admin())
      .send({ priceCents: 900000 });
    expect(res.status).toBe(200);
    expect(res.body.priceCents).toBe(900000);
  });

  it("devuelve 404 si la cancha no existe", async () => {
    const res = await request(app)
      .patch("/admin/courts/00000000-0000-0000-0000-000000000000")
      .set(admin())
      .send({ isActive: false });
    expect(res.status).toBe(404);
  });

  it("desactivar una cancha sin reservas futuras no avisa nada", async () => {
    const created = await request(app)
      .post("/admin/courts")
      .set(admin())
      .send({ name: "Cancha 1", priceCents: 800000 });
    const res = await request(app)
      .patch(`/admin/courts/${created.body.id}`)
      .set(admin())
      .send({ isActive: false });
    expect(res.status).toBe(200);
    expect(res.body.isActive).toBe(false);
    expect(res.body.warning).toBeUndefined();
  });

  it("desactivar una cancha con reservas futuras avisa y conserva las reservas", async () => {
    const created = await request(app)
      .post("/admin/courts")
      .set(admin())
      .send({ name: "Cancha 1", priceCents: 800000 });
    const user = await prisma.user.findUnique({ where: { email: "ana@padel.test" } });
    await prisma.booking.create({
      data: {
        userId: user!.id,
        courtId: created.body.id,
        startAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
        priceCents: 800000,
      },
    });

    const res = await request(app)
      .patch(`/admin/courts/${created.body.id}`)
      .set(admin())
      .send({ isActive: false });

    expect(res.status).toBe(200);
    expect(res.body.warning.futureBookings).toBe(1);
    expect(await prisma.booking.count()).toBe(1);
  });
});