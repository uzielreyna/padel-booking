import { DateTime } from "luxon";

export type Slot = { startAt: Date; endAt: Date };

export function generateSlots(
  date: string,
  openingTime: string,
  closingTime: string,
  slotMinutes: number,
  timezone: string
): Slot[] {
  const open = DateTime.fromISO(`${date}T${openingTime}`, { zone: timezone });
  const close = DateTime.fromISO(`${date}T${closingTime}`, { zone: timezone });

  if (!open.isValid || !close.isValid) return [];

  const slots: Slot[] = [];
  let cursor = open;
  while (cursor.plus({ minutes: slotMinutes }) <= close) {
    const end = cursor.plus({ minutes: slotMinutes });
    slots.push({ startAt: cursor.toJSDate(), endAt: end.toJSDate() });
    cursor = end;
  }
  return slots;
}

export function isRangeAllowed(
  date: string,
  timezone: string,
  now: Date,
  maxDaysAhead: number
): boolean {
  const day = DateTime.fromISO(date, { zone: timezone });
  if (!day.isValid) return false;
  const today = DateTime.fromJSDate(now, { zone: timezone }).startOf("day");
  const diff = day.startOf("day").diff(today, "days").days;
  return diff >= 0 && diff <= maxDaysAhead;
}