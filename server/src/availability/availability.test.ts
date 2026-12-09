import { describe, it, expect, beforeEach, afterAll } from "vitest";
import request from "supertest";
import bcrypt from "bcrypt";
import { DateTime } from "luxon";
import { app } from "../app";
import { prisma } from "../prisma";
import { getAvailability } from "./service";

const TZ = "America/Argentina/Cordoba";
let token: string;
let userId: string;

const tomorrow = () =>
  DateTime.now().setZone(TZ).plus({ days: 1 }).toFormat("yyyy-MM-dd");

const slotAt = (date: string, time: string) =>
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
  const user = await prisma.user.create({
    data: { name: "Ana", email: "ana@padel.test", passwordHash },
  });
  userId = user.id;
  await prisma.settings.create({
    data: {
      id: 1,
      openingTime: new Date("1970-01-01T08:00:00Z"),
      closingTime: new Date("1970-01-01T23:00:00Z"),
    },
  });
  await prisma.court.create({ data: { name: "Cancha 1", priceCents: 800000 } });
  await prisma.court.create({ data: { name: "Cancha 2", priceCents: 800000 } });
  const res = await request(app)
    .post("/auth/login")
    .send({ email: "ana@padel.test", password: "password123" });
  token = res.body.token;
});

afterAll(async () => {
  await clean();
  await prisma.$disconnect();
});

const auth = () => ({ Authorization: `Bearer ${token}` });

describe("GET /availability (US-03)", () => {
  it("exige sesión", async () => {
    const res = await request(app).get(`/availability?date=${tomorrow()}`);
    expect(res.status).toBe(401);
  });

  it("devuelve las canchas con 15 slots libres", async () => {
    const res = await request(app)
      .get(`/availability?date=${tomorrow()}`)
      .set(auth());
    expect(res.status).toBe(200);
    expect(res.body.courts).toHaveLength(2);
    expect(res.body.courts[0].slots).toHaveLength(15);
    expect(
      res.body.courts[0].slots.every((s: { status: string }) => s.status === "available")
    ).toBe(true);
  });

  it("rechaza fechas pasadas, de más de 30 días y mal formadas", async () => {
    const past = DateTime.now().setZone(TZ).minus({ days: 1 }).toFormat("yyyy-MM-dd");
    const far = DateTime.now().setZone(TZ).plus({ days: 31 }).toFormat("yyyy-MM-dd");
    for (const d of [past, far, "basura"]) {
      const res = await request(app).get(`/availability?date=${d}`).set(auth());
      expect(res.status).toBe(400);
    }
  });

  it("no incluye canchas inactivas", async () => {
    await prisma.court.update({ where: { name: "Cancha 2" }, data: { isActive: false } });
    const res = await request(app)
      .get(`/availability?date=${tomorrow()}`)
      .set(auth());
    expect(res.body.courts).toHaveLength(1);
    expect(res.body.courts[0].name).toBe("Cancha 1");
  });

  it("marca como ocupado solo el horario y la cancha reservados", async () => {
    const date = tomorrow();
    const court = await prisma.court.findUnique({ where: { name: "Cancha 1" } });
    await prisma.booking.create({
      data: {
        userId,
        courtId: court!.id,
        startAt: slotAt(date, "19:00"),
        priceCents: 800000,
      },
    });
    const res = await request(app).get(`/availability?date=${date}`).set(auth());
    const c1 = res.body.courts.find((c: { name: string }) => c.name === "Cancha 1");
    const c2 = res.body.courts.find((c: { name: string }) => c.name === "Cancha 2");
    const iso = slotAt(date, "19:00").toISOString();
    expect(c1.slots.find((s: { startAt: string }) => s.startAt === iso).status).toBe("booked");
    expect(c2.slots.find((s: { startAt: string }) => s.startAt === iso).status).toBe("available");
  });

  it("una reserva cancelada vuelve a mostrarse libre", async () => {
    const date = tomorrow();
    const court = await prisma.court.findUnique({ where: { name: "Cancha 1" } });
    await prisma.booking.create({
      data: {
        userId,
        courtId: court!.id,
        startAt: slotAt(date, "19:00"),
        priceCents: 800000,
        status: "cancelled",
        cancelledAt: new Date(),
      },
    });
    const res = await request(app).get(`/availability?date=${date}`).set(auth());
    const c1 = res.body.courts.find((c: { name: string }) => c.name === "Cancha 1");
    const iso = slotAt(date, "19:00").toISOString();
    expect(c1.slots.find((s: { startAt: string }) => s.startAt === iso).status).toBe("available");
  });

  it("un bloqueo sin cancha afecta a todas las canchas", async () => {
    const date = tomorrow();
    const admin = await prisma.user.create({
      data: { name: "Admin", email: "admin@padel.test", passwordHash: "x", role: "admin" },
    });
    await prisma.block.create({
      data: {
        courtId: null,
        startAt: slotAt(date, "10:00"),
        endAt: slotAt(date, "12:00"),
        createdById: admin.id,
      },
    });
    const res = await request(app).get(`/availability?date=${date}`).set(auth());
    const blockedIso = [slotAt(date, "10:00"), slotAt(date, "11:00")].map((d) =>
      d.toISOString()
    );
    for (const court of res.body.courts) {
      const blocked = court.slots
        .filter((s: { status: string }) => s.status === "blocked")
        .map((s: { startAt: string }) => s.startAt);
      expect(blocked).toEqual(blockedIso);
    }
  });

  it("un bloqueo de una cancha no afecta a la otra", async () => {
    const date = tomorrow();
    const admin = await prisma.user.create({
      data: { name: "Admin", email: "admin@padel.test", passwordHash: "x", role: "admin" },
    });
    const c1 = await prisma.court.findUnique({ where: { name: "Cancha 1" } });
    await prisma.block.create({
      data: {
        courtId: c1!.id,
        startAt: slotAt(date, "10:00"),
        endAt: slotAt(date, "11:00"),
        createdById: admin.id,
      },
    });
    const res = await request(app).get(`/availability?date=${date}`).set(auth());
    const r1 = res.body.courts.find((c: { name: string }) => c.name === "Cancha 1");
    const r2 = res.body.courts.find((c: { name: string }) => c.name === "Cancha 2");
    expect(r1.slots.filter((s: { status: string }) => s.status === "blocked")).toHaveLength(1);
    expect(r2.slots.filter((s: { status: string }) => s.status === "blocked")).toHaveLength(0);
  });
});

describe("getAvailability: horarios pasados", () => {
  it("marca como pasados los slots anteriores a 'ahora'", async () => {
    const date = tomorrow();
    const now = slotAt(date, "12:30");
    const result = await getAvailability(date, now);
    const slots = result!.courts[0].slots;
    const status = (time: string) =>
      slots.find((s) => s.startAt === slotAt(date, time).toISOString())!.status;
    expect(status("08:00")).toBe("past");
    expect(status("12:00")).toBe("past");
    expect(status("13:00")).toBe("available");
  });
});