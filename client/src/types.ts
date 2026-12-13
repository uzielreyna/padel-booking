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