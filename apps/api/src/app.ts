import cors from "cors";
import express from "express";
import morgan from "morgan";
import { corsOrigins } from "./config/env.js";
import { errorHandler, notFound } from "./middleware/error.js";
import { authRouter } from "./routes/auth.js";
import { highlightsRouter } from "./routes/highlights.js";

export function createApp() {
  const app = express();

  app.use(cors({ origin: corsOrigins.length > 0 ? corsOrigins : true }));
  app.use(express.json({ limit: "1mb" }));
  app.use(morgan("dev"));

  app.get("/health", (_req, res) => res.json({ ok: true }));
  app.use(authRouter);
  app.use(highlightsRouter);
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
