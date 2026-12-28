import { randomUUID } from "node:crypto";
import compression from "compression";
import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import helmet from "helmet";
import mongoose from "mongoose";
import multer from "multer";
import { pinoHttp } from "pino-http";
import type { ApiError } from "@diic/shared";
import type { Env } from "./env";
import { HttpError } from "./lib/http";
import { sameSiteOnly } from "./middleware/auth";
import { generalLimit } from "./middleware/limits";
import { adminRoutes, authRoutes } from "./routes/admin";
import { publicRoutes } from "./routes/public";

export function createApp(env: Env) {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", env.BEHIND_PROXY);

  // Render checks these. Liveness never touches the database, readiness does.
  app.get("/api/health", (_req, res) => { res.json({ ok: true }); });
  app.get("/api/ready", (_req, res) => {
    const ok = mongoose.connection.readyState === 1;
    res.status(ok ? 200 : 503).json({ ok });
  });

  if (env.NODE_ENV !== "test") {
    app.use(pinoHttp({
      level: env.LOG_LEVEL,
      genReqId: () => randomUUID(),
      redact: ["req.headers.cookie", "req.headers.authorization", 'res.headers["set-cookie"]'],
      ...(env.NODE_ENV === "development" && { transport: { target: "pino-pretty", options: { singleLine: true, ignore: "req,res,pid,hostname" } } }),
    }));
  }
  app.use(helmet({ crossOriginResourcePolicy: { policy: "same-site" } }));
  app.use(cors({ origin: env.SITE_ORIGINS, methods: ["GET", "POST"] }));
  app.use(sameSiteOnly(env));
  app.use(compression());
  app.use(generalLimit);
  app.use(express.json({ limit: "64kb" }));
  app.use(cookieParser());

  app.use("/api/auth", authRoutes(env));
  app.use("/api/admin", adminRoutes(env));
  app.use("/api", publicRoutes);
  app.use((_req, _res, next) => next(new HttpError(404, "Not found.")));

  const onError: ErrorRequestHandler = (err, req, res, next) => {
    if (res.headersSent) return next(err);
    const send = (status: number, body: ApiError) => res.status(status).json(body);
    if (err instanceof HttpError) return void send(err.status, { error: err.message, ...(err.fields && { fields: err.fields }) });
    if (err instanceof multer.MulterError) {
      const message = err.code === "LIMIT_FILE_SIZE" ? "File size must be under 20MB." : "That upload could not be read.";
      return void send(err.code === "LIMIT_FILE_SIZE" ? 413 : 400, { error: message, fields: { pitch_deck: message } });
    }
    if (typeof err?.status === "number" && err.status < 500) return void send(err.status, { error: "The request could not be read." });
    if (req.log) req.log.error({ err }, "unhandled");
    else console.error(err);
    send(500, { error: "Something went wrong on our side. Please try again." });
  };
  app.use(onError);
  return app;
}
