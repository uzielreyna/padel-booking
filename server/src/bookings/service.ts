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