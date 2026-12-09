import express from "express";
import cors from "cors";
import { authRouter } from "./auth/routes";
import { requireAuth, requireAdmin } from "./auth/middleware";

export const app = express();

app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/auth", authRouter);

app.get("/admin/ping", requireAuth, requireAdmin, (_req, res) => {
  res.json({ ok: true });
});