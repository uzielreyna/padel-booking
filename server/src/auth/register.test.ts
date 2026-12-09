import { describe, it, expect, beforeEach, afterAll } from "vitest";
import request from "supertest";
import { app } from "../app";
import { prisma } from "../prisma";

beforeEach(async () => {
  await prisma.booking.deleteMany();
  await prisma.user.deleteMany();
});

afterAll(async () => {
  await prisma.user.deleteMany();
  await prisma.$disconnect();
});

const valid = { name: "Ana", email: "ana@padel.test", password: "password123" };

describe("POST /auth/register (US-01)", () => {
  it("crea la cuenta, devuelve token y rol client", async () => {
    const res = await request(app).post("/auth/register").send(valid);

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTypeOf("string");
    expect(res.body.user.role).toBe("client");
    expect(res.body.user.email).toBe("ana@padel.test");
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  it("guarda la contraseña hasheada", async () => {
    await request(app).post("/auth/register").send(valid);
    const user = await prisma.user.findUnique({ where: { email: valid.email } });

    expect(user?.passwordHash).not.toBe(valid.password);
    expect(user?.passwordHash.startsWith("$2")).toBe(true);
  });

  it("rechaza emails repetidos con 409", async () => {
    await request(app).post("/auth/register").send(valid);
    const res = await request(app).post("/auth/register").send(valid);

    expect(res.status).toBe(409);
  });

  it("trata el email sin distinguir mayúsculas", async () => {
    await request(app).post("/auth/register").send(valid);
    const res = await request(app)
      .post("/auth/register")
      .send({ ...valid, email: "ANA@padel.test" });

    expect(res.status).toBe(409);
  });

  it("rechaza contraseñas de menos de 8 caracteres", async () => {
    const res = await request(app)
      .post("/auth/register")
      .send({ ...valid, password: "corta" });

    expect(res.status).toBe(400);
  });

  it("rechaza emails inválidos", async () => {
    const res = await request(app)
      .post("/auth/register")
      .send({ ...valid, email: "no-es-un-email" });

    expect(res.status).toBe(400);
  });

  it("ignora un rol enviado en el body", async () => {
    const res = await request(app)
      .post("/auth/register")
      .send({ ...valid, role: "admin" });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe("client");
  });
});