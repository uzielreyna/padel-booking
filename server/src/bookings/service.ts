import { Prisma } from "@prisma/client";
import { DateTime } from "luxon";
import { prisma } from "../prisma";
import { generateSlots } from "../availability/slots";
import { MAX_DAYS_AHEAD } from "../availability/service";

export class BookingError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

const hhmm = (d: Date) => d.toISOString().slice(11, 16);

export async function createBooking(
  userId: string,
  courtId: string,
  startAt: Date,
  now: Date = new Date()
) {
  const settings = await prisma.settings.findUnique({ where: { id: 1 } });
  if (!settings) throw new BookingError(404, "Configuración no inicializada");

  if (startAt <= now) {
    throw new BookingError(400, "No se puede reservar en el pasado");
  }
  const limit = DateTime.fromJSDate(now).plus({ days: MAX_DAYS_AHEAD }).toJSDate();
  if (startAt > limit) {
    throw new BookingError(
      400,
      `No se puede reservar con más de ${MAX_DAYS_AHEAD} días de anticipación`
    );
  }

  const localDate = DateTime.fromJSDate(startAt, { zone: settings.timezone }).toFormat(
    "yyyy-MM-dd"
  );
  const validSlots = generateSlots(
    localDate,
    hhmm(settings.openingTime),
    hhmm(settings.closingTime),
    settings.slotMinutes,
    settings.timezone
  );
  const slot = validSlots.find((s) => s.startAt.getTime() === startAt.getTime());
  if (!slot) {
    throw new BookingError(400, "El horario no corresponde a un turno válido");
  }

  const court = await prisma.court.findUnique({ where: { id: courtId } });
  if (!court || !court.isActive) {
    throw new BookingError(404, "Cancha no disponible");
  }

  const blocked = await prisma.block.findFirst({
    where: {
      OR: [{ courtId: null }, { courtId }],
      startAt: { lt: slot.endAt },
      endAt: { gt: slot.startAt },
    },
  });
  if (blocked) {
    throw new BookingError(409, "El horario está bloqueado");
  }

  try {
    return await prisma.booking.create({
      data: { userId, courtId, startAt, priceCents: court.priceCents },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new BookingError(409, "Ese horario ya fue reservado");
    }
    throw e;
  }
}

export const CANCEL_MIN_HOURS = 24;

export async function listMyBookings(userId: string, now: Date = new Date()) {
  const bookings = await prisma.booking.findMany({
    where: { userId },
    include: { court: { select: { name: true } } },
    orderBy: { startAt: "asc" },
  });

  const toDto = (b: (typeof bookings)[number]) => ({
    id: b.id,
    courtId: b.courtId,
    courtName: b.court.name,
    startAt: b.startAt.toISOString(),
    priceCents: b.priceCents,
    status: b.status,
    cancellable:
      b.status === "confirmed" &&
      b.startAt.getTime() - now.getTime() >= CANCEL_MIN_HOURS * 60 * 60 * 1000,
  });

  const upcoming = bookings
    .filter((b) => b.status === "confirmed" && b.startAt > now)
    .map(toDto);
  const history = bookings
    .filter((b) => !(b.status === "confirmed" && b.startAt > now))
    .map(toDto)
    .reverse();

  return { upcoming, history };
}

export async function cancelBooking(
  bookingId: string,
  userId: string,
  now: Date = new Date()
) {
  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking || booking.userId !== userId) {
    throw new BookingError(404, "Reserva no encontrada");
  }
  if (booking.status === "cancelled") {
    throw new BookingError(409, "La reserva ya está cancelada");
  }
  if (booking.startAt.getTime() - now.getTime() < CANCEL_MIN_HOURS * 60 * 60 * 1000) {
    throw new BookingError(
      403,
      `Solo se puede cancelar con ${CANCEL_MIN_HOURS} horas o más de anticipación`
    );
  }

  return prisma.booking.update({
    where: { id: bookingId },
    data: { status: "cancelled", cancelledAt: now, cancelledById: userId },
  });
}

export async function adminAgenda(date: string) {
  const settings = await prisma.settings.findUnique({ where: { id: 1 } });
  if (!settings) throw new BookingError(404, "Configuración no inicializada");

  const dayStart = DateTime.fromISO(date, { zone: settings.timezone }).startOf("day");
  if (!dayStart.isValid) throw new BookingError(400, "Fecha inválida");
  const dayEnd = dayStart.plus({ days: 1 });

  const bookings = await prisma.booking.findMany({
    where: {
      status: "confirmed",
      startAt: { gte: dayStart.toJSDate(), lt: dayEnd.toJSDate() },
    },
    include: {
      court: { select: { name: true } },
      user: { select: { name: true, email: true } },
    },
    orderBy: [{ startAt: "asc" }],
  });

  return {
    date,
    bookings: bookings.map((b) => ({
      id: b.id,
      courtId: b.courtId,
      courtName: b.court.name,
      startAt: b.startAt.toISOString(),
      priceCents: b.priceCents,
      customer: { name: b.user.name, email: b.user.email },
    })),
  };
}

export async function adminCancelBooking(
  bookingId: string,
  adminId: string,
  now: Date = new Date()
) {
  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking) throw new BookingError(404, "Reserva no encontrada");
  if (booking.status === "cancelled") {
    throw new BookingError(409, "La reserva ya está cancelada");
  }

  return prisma.booking.update({
    where: { id: bookingId },
    data: { status: "cancelled", cancelledAt: now, cancelledById: adminId },
  });
}