import { describe, it, expect, beforeEach, afterAll } from "vitest";
import request from "supertest";
import bcrypt from "bcrypt";
import { app } from "../app";
import { prisma } from "../prisma";

const password = "password123";

beforeEach(async () => {
  await prisma.booking.deleteMany();
  await prisma.user.deleteMany();
  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.user.create({
    data: { name: "Ana", email: "ana@padel.test", passwordHash },
  });
  await prisma.user.create({
    data: { name: "Admin", email: "admin@padel.test", passwordHash, role: "admin" },
  });
});

afterAll(async () => {
  await prisma.booking.deleteMany();
  await prisma.user.deleteMany();
  await prisma.$disconnect();
});

const login = (email: string, pass = password) =>
  request(app).post("/auth/login").send({ email, password: pass });

describe("POST /auth/login (US-02)", () => {
  it("con credenciales correctas devuelve token", async () => {
    const res = await login("ana@padel.test");
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTypeOf("string");
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  it("con contraseña incorrecta devuelve 401 genérico", async () => {
    const res = await login("ana@padel.test", "incorrecta");
    expect(res.status).toBe(401);
    expect(res.body.error).toBe("Credenciales inválidas");
  });

  it("con email inexistente devuelve exactamente el mismo mensaje", async () => {
    const wrongPass = await login("ana@padel.test", "incorrecta");
    const noUser = await login("nadie@padel.test");
    expect(noUser.status).toBe(401);
    expect(noUser.body).toEqual(wrongPass.body);
  });

  it("no distingue mayúsculas en el email", async () => {
    const res = await login("ANA@padel.test");
    expect(res.status).toBe(200);
  });
});

describe("GET /auth/me y control de acceso (US-02, US-12)", () => {
  it("sin token devuelve 401", async () => {
    const res = await request(app).get("/auth/me");
    expect(res.status).toBe(401);
  });

  it("con token inválido devuelve 401", async () => {
    const res = await request(app)
      .get("/auth/me")
      .set("Authorization", "Bearer token-falso");
    expect(res.status).toBe(401);
  });

  it("con token válido devuelve el usuario", async () => {
    const { body } = await login("ana@padel.test");
    const res = await request(app)
      .get("/auth/me")
      .set("Authorization", `Bearer ${body.token}`);
    expect(res.status).toBe(200);
    expect(res.body.email).toBe("ana@padel.test");
  });

  it("un cliente en una ruta de admin recibe 403", async () => {
    const { body } = await login("ana@padel.test");
    const res = await request(app)
      .get("/admin/courts")
      .set("Authorization", `Bearer ${body.token}`);
    expect(res.status).toBe(403);
  });

  it("un usuario sin sesión en una ruta de admin recibe 401", async () => {
    const res = await request(app).get("/admin/courts");
    expect(res.status).toBe(401);
  });

  it("un admin accede a la ruta de admin", async () => {
    const { body } = await login("admin@padel.test");
    const res = await request(app)
      .get("/admin/courts")
      .set("Authorization", `Bearer ${body.token}`);
    expect(res.status).toBe(200);
  });
});