import { Router } from "express";
import { requireAuth, requireAdmin } from "../auth/middleware";
import { adminAgenda, adminCancelBooking, BookingError } from "./service";

export const adminBookingsRouter = Router();

adminBookingsRouter.use(requireAuth, requireAdmin);

adminBookingsRouter.get("/", async (req, res) => {
  const date = String(req.query.date ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return res.status(400).json({ error: "Fecha inválida, use YYYY-MM-DD" });
  }
  try {
    return res.json(await adminAgenda(date));
  } catch (e) {
    if (e instanceof BookingError) {
      return res.status(e.status).json({ error: e.message });
    }
    throw e;
  }
});

adminBookingsRouter.delete("/:id", async (req, res) => {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(req.params.id)) {
    return res.status(404).json({ error: "Reserva no encontrada" });
  }
  try {
    return res.json(await adminCancelBooking(req.params.id, req.auth!.sub));
  } catch (e) {
    if (e instanceof BookingError) {
      return res.status(e.status).json({ error: e.message });
    }
    throw e;
  }
});