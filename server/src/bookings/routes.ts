import { Router } from "express";
import { requireAuth } from "../auth/middleware";
import { createBookingSchema } from "./schemas";
import { createBooking, listMyBookings, cancelBooking, BookingError } from "./service";

export const bookingsRouter = Router();

bookingsRouter.use(requireAuth);

bookingsRouter.post("/", async (req, res) => {
  const parsed = createBookingSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: "Datos inválidos",
      details: parsed.error.flatten().fieldErrors,
    });
  }

  try {
    const booking = await createBooking(
      req.auth!.sub,
      parsed.data.courtId,
      new Date(parsed.data.startAt)
    );
    return res.status(201).json(booking);
  } catch (e) {
    if (e instanceof BookingError) {
      return res.status(e.status).json({ error: e.message });
    }
    throw e;
  }
});

bookingsRouter.get("/mine", async (req, res) => {
  res.json(await listMyBookings(req.auth!.sub));
});

bookingsRouter.delete("/:id", async (req, res) => {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(req.params.id)) {
    return res.status(404).json({ error: "Reserva no encontrada" });
  }

  try {
    const booking = await cancelBooking(req.params.id, req.auth!.sub);
    return res.json(booking);
  } catch (e) {
    if (e instanceof BookingError) {
      return res.status(e.status).json({ error: e.message });
    }
    throw e;
  }
});