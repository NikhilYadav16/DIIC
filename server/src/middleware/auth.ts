import type { CookieOptions, NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import type { Env } from "../env";
import { HttpError } from "../lib/http";
import { Admin } from "../models";

export const COOKIE = "diic_admin";
const HOURS = 12;

export const cookieOptions = (env: Env): CookieOptions => ({
  httpOnly: true, sameSite: "strict", secure: env.NODE_ENV === "production", path: "/api",
});

export function startSession(res: Response, env: Env, admin: { id: string }) {
  const token = jwt.sign({}, env.JWT_SECRET, { subject: admin.id, expiresIn: `${HOURS}h`, algorithm: "HS256" });
  res.cookie(COOKIE, token, { ...cookieOptions(env), maxAge: HOURS * 3_600_000 });
}

export const requireAdmin = (env: Env) => async (req: Request, res: Response, next: NextFunction) => {
  const signedOut = new HttpError(401, "Please sign in.");
  let subject: string;
  try {
    subject = String(jwt.verify(req.cookies?.[COOKIE] ?? "", env.JWT_SECRET, { algorithms: ["HS256"] }).sub);
  } catch {
    throw signedOut;
  }
  // looked up each time, so removing an admin takes effect immediately
  const admin = await Admin.findById(subject).select("email").lean();
  if (!admin) throw signedOut;
  res.locals.admin = { id: subject, email: admin.email };
  res.set("Cache-Control", "no-store");
  next();
};

/** Refuse state-changing requests that a browser sends from some other site. */
export const sameSiteOnly = (env: Env) => (req: Request, _res: Response, next: NextFunction) => {
  const origin = req.get("origin");
  if (["GET", "HEAD", "OPTIONS"].includes(req.method) || !origin) return next();
  if (env.SITE_ORIGINS.includes(origin)) return next();
  try {
    if (new URL(origin).host === req.get("host")) return next();
  } catch { /* not a URL: fall through */ }
  throw new HttpError(403, "This request came from an address the server does not recognise.");
};
