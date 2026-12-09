import { describe, it, expect } from "vitest";
import { generateSlots, isRangeAllowed } from "./slots";

const TZ = "America/Argentina/Cordoba";

describe("generateSlots", () => {
  it("genera 15 slots de 60 min entre 08:00 y 23:00", () => {
    const slots = generateSlots("2026-12-10", "08:00", "23:00", 60, TZ);
    expect(slots).toHaveLength(15);
  });

  it("el primer slot de las 08:00 locales es 11:00 UTC", () => {
    const [first] = generateSlots("2026-12-10", "08:00", "23:00", 60, TZ);
    expect(first.startAt.toISOString()).toBe("2026-12-10T11:00:00.000Z");
  });

  it("el último slot termina justo al cierre", () => {
    const slots = generateSlots("2026-12-10", "08:00", "23:00", 60, TZ);
    expect(slots[slots.length - 1].endAt.toISOString()).toBe("2026-12-11T02:00:00.000Z");
  });

  it("no genera un slot que se pase del cierre", () => {
    const slots = generateSlots("2026-12-10", "08:00", "09:30", 60, TZ);
    expect(slots).toHaveLength(1);
  });

  it("devuelve vacío con una fecha inválida", () => {
    expect(generateSlots("no-es-fecha", "08:00", "23:00", 60, TZ)).toEqual([]);
  });
});

describe("isRangeAllowed", () => {
  const now = new Date("2026-12-10T15:00:00Z");

  it("permite hoy y hasta 30 días adelante", () => {
    expect(isRangeAllowed("2026-12-10", TZ, now, 30)).toBe(true);
    expect(isRangeAllowed("2027-01-09", TZ, now, 30)).toBe(true);
  });

  it("rechaza ayer y más de 30 días", () => {
    expect(isRangeAllowed("2026-12-09", TZ, now, 30)).toBe(false);
    expect(isRangeAllowed("2027-01-10", TZ, now, 30)).toBe(false);
  });

  it("rechaza fechas inválidas", () => {
    expect(isRangeAllowed("basura", TZ, now, 30)).toBe(false);
  });
});