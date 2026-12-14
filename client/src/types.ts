export type SlotStatus = "available" | "booked" | "blocked" | "past";

export type CourtAvailability = {
  id: string;
  name: string;
  priceCents: number;
  slots: { startAt: string; status: SlotStatus }[];
};

export type Availability = {
  date: string;
  courts: CourtAvailability[];
};

export type Booking = {
  id: string;
  courtId: string;
  courtName: string;
  startAt: string;
  priceCents: number;
  status: "confirmed" | "cancelled";
  cancellable: boolean;
};
export type Court = {
  id: string;
  name: string;
  priceCents: number;
  isActive: boolean;
  warning?: { futureBookings: number };
};

export type Settings = {
  openingTime: string;
  closingTime: string;
  slotMinutes: number;
  timezone: string;
};
export type AgendaBooking = {
  id: string;
  courtId: string;
  courtName: string;
  startAt: string;
  priceCents: number;
  customer: { name: string; email: string };
};
export type Block = {
  id: string;
  courtId: string | null;
  startAt: string;
  endAt: string;
  reason: string | null;
};

export type BlockConflict = {
  id: string;
  courtName: string;
  startAt: string;
  customer: { name: string; email: string };
};