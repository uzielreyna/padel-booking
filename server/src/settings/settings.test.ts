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
  await prisma.user.deleteMany();
  await prisma.settings.deleteMany();

  const passwordHash = await bcrypt.hash("password123", 10);
  await prisma.user.create({
    data: { name: "Admin", email: "admin@padel.test", passwordHash, role: "admin" },
  });
  await prisma.user.create({
    data: { name: "Ana", email: "ana@padel.test", passwordHash },
  });
  await prisma.settings.create({
    data: {
      id: 1,
      openingTime: new Date("1970-01-01T08:00:00Z"),
      closingTime: new Date("1970-01-01T23:00:00Z"),
    },
  });

  adminToken = await loginAs("admin@padel.test");
  clientToken = await loginAs("ana@padel.test");
});

afterAll(async () => {
  await prisma.booking.deleteMany();
  await prisma.user.deleteMany();
  await prisma.settings.deleteMany();
  await prisma.$disconnect();
});

const admin = () => ({ Authorization: `Bearer ${adminToken}` });

describe("Operating hours (US-08)", () => {
  it("un cliente recibe 403 y sin sesión 401", async () => {
    const client = await request(app)
      .get("/admin/settings")
      .set("Authorization", `Bearer ${clientToken}`);
    const anon = await request(app).get("/admin/settings");
    expect(client.status).toBe(403);
    expect(anon.status).toBe(401);
  });

  it("el admin lee el horario actual", async () => {
    const res = await request(app).get("/admin/settings").set(admin());
    expect(res.status).toBe(200);
    expect(res.body.openingTime).toBe("08:00");
    expect(res.body.closingTime).toBe("23:00");
    expect(res.body.slotMinutes).toBe(60);
  });

  it("el admin actualiza apertura y cierre", async () => {
    const res = await request(app)
      .put("/admin/settings")
      .set(admin())
      .send({ openingTime: "09:00", closingTime: "22:00" });
    expect(res.status).toBe(200);
    expect(res.body.openingTime).toBe("09:00");
    expect(res.body.closingTime).toBe("22:00");

    const again = await request(app).get("/admin/settings").set(admin());
    expect(again.body.openingTime).toBe("09:00");
  });

  it("rechaza un cierre anterior o igual a la apertura", async () => {
    const before = await request(app)
      .put("/admin/settings")
      .set(admin())
      .send({ openingTime: "20:00", closingTime: "10:00" });
    const equal = await request(app)
      .put("/admin/settings")
      .set(admin())
      .send({ openingTime: "10:00", closingTime: "10:00" });
    expect(before.status).toBe(400);
    expect(equal.status).toBe(400);
  });

  it("rechaza formatos de hora inválidos", async () => {
    const res = await request(app)
      .put("/admin/settings")
      .set(admin())
      .send({ openingTime: "8am", closingTime: "25:00" });
    expect(res.status).toBe(400);
  });
});