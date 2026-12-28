import { Router } from "express";
import type { Model } from "mongoose";
import {
  announcementSchema, applicationStatusSchema, eventSchema, loginSchema, messageStatusSchema, sessionSchema,
} from "@diic/shared";
import type { z } from "zod";
import type { Env } from "../env";
import { readDeck, removeDeck } from "../lib/decks";
import { HttpError, idParam, paging, parse } from "../lib/http";
import { decoyHash, verifyPassword } from "../lib/passwords";
import { COOKIE, cookieOptions, requireAdmin, startSession } from "../middleware/auth";
import { loginLimit } from "../middleware/limits";
import { Admin, Announcement, Application, ContactMessage, Event, NetworkMember, Session } from "../models";

export function authRoutes(env: Env) {
  const r = Router();
  r.post("/login", ...loginLimit, async (req, res) => {
    const { email, password } = parse(loginSchema, req.body);
    const admin = await Admin.findOne({ email });
    const ok = await verifyPassword(password, admin?.password ?? (await decoyHash));
    if (!admin || !ok) throw new HttpError(401, "That email and password do not match.");
    startSession(res, env, { id: admin.id });
    res.json({ email: admin.email });
  });
  r.post("/logout", (_req, res) => {
    res.clearCookie(COOKIE, cookieOptions(env)).json({ ok: true });
  });
  r.get("/me", requireAdmin(env), (_req, res) => {
    res.json({ email: res.locals.admin.email });
  });
  return r;
}

type Sort = Record<string, 1 | -1>;

function list(r: Router, path: string, model: Model<any>, sort: Sort) {
  r.get(path, async (req, res) => {
    const { page, limit, skip } = paging(req, 100);
    const where = typeof req.query.status === "string" && req.query.status ? { status: req.query.status } : {};
    const [items, total] = await Promise.all([
      model.find(where).sort(sort).skip(skip).limit(limit),
      model.countDocuments(where),
    ]);
    res.json({ items, page, pages: Math.max(1, Math.ceil(total / limit)), total });
  });
}

function update(r: Router, path: string, model: Model<any>, schema: z.ZodType) {
  r.put(`${path}/:id`, async (req, res) => {
    const doc = await model.findByIdAndUpdate(idParam(req), { $set: parse(schema, req.body) as object }, { returnDocument: "after", runValidators: true });
    if (!doc) throw new HttpError(404, "Not found. It may have been deleted.");
    res.json(doc);
  });
}

/** Things the team writes and publishes. */
function content(r: Router, path: string, model: Model<any>, schema: z.ZodType, sort: Sort) {
  list(r, path, model, sort);
  r.post(path, async (req, res) => { res.status(201).json(await model.create(parse(schema, req.body) as object)); });
  update(r, path, model, schema);
  r.delete(`${path}/:id`, async (req, res) => {
    if (!(await model.findByIdAndDelete(idParam(req)))) throw new HttpError(404, "Already deleted.");
    res.status(204).end();
  });
}

/** Things visitors send in: read, change status, delete. */
function inbox(r: Router, path: string, model: Model<any>, schema: z.ZodType, onDelete?: (doc: any) => Promise<unknown>) {
  list(r, path, model, { created_at: -1 });
  update(r, path, model, schema);
  r.delete(`${path}/:id`, async (req, res) => {
    const doc = await model.findByIdAndDelete(idParam(req));
    if (!doc) throw new HttpError(404, "Already deleted.");
    await onDelete?.(doc);
    res.status(204).end();
  });
}

export function adminRoutes(env: Env) {
  const r = Router();
  r.use(requireAdmin(env));

  r.get("/summary", async (_req, res) => {
    const [applications, messages, network] = await Promise.all(
      [Application, ContactMessage, NetworkMember].map((m) => (m as Model<any>).countDocuments({ status: "new" })),
    );
    res.json({ applications, messages, network });
  });

  content(r, "/announcements", Announcement, announcementSchema, { created_at: -1 });
  content(r, "/events", Event, eventSchema, { starts_at: -1 });
  content(r, "/sessions", Session, sessionSchema, { position: 1 });
  inbox(r, "/messages", ContactMessage, messageStatusSchema);
  inbox(r, "/network", NetworkMember, messageStatusSchema);
  inbox(r, "/applications", Application, applicationStatusSchema, async (d) => d.pitch_deck && removeDeck(d.pitch_deck.id));

  r.get("/applications/:id/deck", async (req, res) => {
    const doc = await Application.findById(idParam(req)).select("pitch_deck").lean();
    if (!doc?.pitch_deck) throw new HttpError(404, "This application has no pitch deck.");
    res.set({
      "Content-Type": "application/pdf",
      "Content-Length": String(doc.pitch_deck.size),
      "Content-Security-Policy": "sandbox",
    });
    res.attachment(doc.pitch_deck.name);
    readDeck(doc.pitch_deck.id).on("error", () => res.destroy()).pipe(res);
  });

  return r;
}
