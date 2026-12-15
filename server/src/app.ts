import express from "express";
import cors from "cors";
import { authRouter } from "./auth/routes";
import { courtsRouter } from "./courts/routes";
import { settingsRouter } from "./settings/routes";
import { availabilityRouter } from "./availability/routes";
import { bookingsRouter } from "./bookings/routes";
import { adminBookingsRouter } from "./bookings/adminRoutes";
import { blocksRouter } from "./blocks/routes";
import helmet from "helmet";
import { authLimiter } from "./auth/rateLimit";

export const app = express();

app.use(helmet());
const allowedOrigin = process.env.CORS_ORIGIN;
app.use(
  cors(allowedOrigin ? { origin: allowedOrigin.split(",") } : undefined)
);
app.use(express.json({ limit: "10kb" }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/auth/login", authLimiter);
app.use("/auth/register", authLimiter);
app.use("/auth", authRouter);
app.use("/admin/courts", courtsRouter);
app.use("/admin/settings", settingsRouter);
app.use("/availability", availabilityRouter);
app.use("/bookings", bookingsRouter);
app.use("/admin/bookings", adminBookingsRouter);
app.use("/admin/blocks", blocksRouter);
