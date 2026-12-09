import express from "express";
import cors from "cors";
import { authRouter } from "./auth/routes";
import { requireAuth, requireAdmin } from "./auth/middleware";
import { courtsRouter } from "./courts/routes";
import { settingsRouter } from "./settings/routes";
import { availabilityRouter } from "./availability/routes";
import { bookingsRouter } from "./bookings/routes";
import { adminBookingsRouter } from "./bookings/adminRoutes";
import { blocksRouter } from "./blocks/routes";

export const app = express();

app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/auth", authRouter);
app.use("/admin/courts", courtsRouter);
app.use("/admin/settings", settingsRouter);
app.use("/availability", availabilityRouter);
app.use("/bookings", bookingsRouter);
app.use("/admin/bookings", adminBookingsRouter);
app.use("/admin/blocks", blocksRouter);

app.get("/admin/ping", requireAuth, requireAdmin, (_req, res) => {
  res.json({ ok: true });
});