import { prisma } from "../prisma";
import { generateSlots } from "./slots";

export const MAX_DAYS_AHEAD = 30;

export type SlotStatus = "available" | "booked" | "blocked" | "past";

export async function getAvailability(date: string, now: Date = new Date()) {
  const settings = await prisma.settings.findUnique({ where: { id: 1 } });
  if (!settings) return null;

  const hhmm = (d: Date) => d.toISOString().slice(11, 16);
  const slots = generateSlots(
    date,
    hhmm(settings.openingTime),
    hhmm(settings.closingTime),
    settings.slotMinutes,
    settings.timezone
  );
  if (slots.length === 0) return { date, courts: [] };

  const rangeStart = slots[0].startAt;
  const rangeEnd = slots[slots.length - 1].endAt;

  const [courts, bookings, blocks] = await Promise.all([
    prisma.court.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
    prisma.booking.findMany({
      where: { status: "confirmed", startAt: { gte: rangeStart, lt: rangeEnd } },
      select: { courtId: true, startAt: true },
    }),
    prisma.block.findMany({
      where: { startAt: { lt: rangeEnd }, endAt: { gt: rangeStart } },
    }),
  ]);

  const booked = new Set(
    bookings.map((b) => `${b.courtId}|${b.startAt.getTime()}`)
  );

  return {
    date,
    courts: courts.map((court) => ({
      id: court.id,
      name: court.name,
      priceCents: court.priceCents,
      slots: slots.map((slot) => {
        let status: SlotStatus = "available";
        if (slot.startAt <= now) status = "past";
        else if (booked.has(`${court.id}|${slot.startAt.getTime()}`)) status = "booked";
        else if (
          blocks.some(
            (bl) =>
              (bl.courtId === null || bl.courtId === court.id) &&
              bl.startAt < slot.endAt &&
              bl.endAt > slot.startAt
          )
        )
          status = "blocked";
        return { startAt: slot.startAt.toISOString(), status };
      }),
    })),
  };
}