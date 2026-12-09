import { Router } from "express";
import { requireAuth } from "../auth/middleware";
import { createBookingSchema } from "./schemas";
import { createBooking, BookingError } from "./service";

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