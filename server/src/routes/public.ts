import { Router, type Request, type Response } from "express";
import type { Model } from "mongoose";
import { EVENT_TYPES, applicationSchema, contactSchema, networkSchema } from "@diic/shared";
import { receiveDeck, removeDeck } from "../lib/decks";
import { isDuplicate, paging, parse } from "../lib/http";
import { formLimit } from "../middleware/limits";
import { Announcement, Application, ContactMessage, Event, NetworkMember, Session } from "../models";

export const publicRoutes = Router();

const cached = (res: Response) => res.set("Cache-Control", "public, max-age=60, stale-while-revalidate=600");

publicRoutes.get("/announcements", async (req, res) => {
  const { page, limit, skip } = paging(req);
  const where = { published: true };
  const [items, total] = await Promise.all([
    Announcement.find(where).sort({ created_at: -1 }).skip(skip).limit(limit),
    Announcement.countDocuments(where),
  ]);
  cached(res).json({ items, page, pages: Math.max(1, Math.ceil(total / limit)), total });
});

publicRoutes.get("/events", async (req, res) => {
  const { page, limit, skip } = paging(req);
  const past = req.query.when === "past";
  const type = EVENT_TYPES.find((t) => t === req.query.type);
  const where = { published: true, ends_at: past ? { $lt: new Date() } : { $gte: new Date() }, ...(type && { type }) };
  const [items, total] = await Promise.all([
    Event.find(where).sort({ starts_at: past ? -1 : 1 }).skip(skip).limit(limit),
    Event.countDocuments(where),
  ]);
  cached(res).json({ items, page, pages: Math.max(1, Math.ceil(total / limit)), total });
});

publicRoutes.get("/sessions", async (_req, res) => {
  cached(res).json({ items: await Session.find({ published: true }).sort({ position: 1 }).limit(50) });
});

/** Saves once per submission_id. A repeat gets the same answer as the original. */
async function saveOnce(model: Model<any>, doc: Record<string, unknown>) {
  try {
    await model.create(doc);
    return true;
  } catch (e) {
    if (isDuplicate(e)) return false;
    throw e;
  }
}
const received = (res: Response) => res.status(201).json({ ok: true });

publicRoutes.post("/contact", formLimit, async (req, res) => {
  const { company_fax, ...doc } = parse(contactSchema, req.body);
  if (!company_fax) await saveOnce(ContactMessage, doc);
  received(res);
});

publicRoutes.post("/network", formLimit, async (req, res) => {
  const { company_fax, ...doc } = parse(networkSchema, req.body);
  if (!company_fax) await saveOnce(NetworkMember, doc);
  received(res);
});

publicRoutes.post("/applications", formLimit, receiveDeck, async (req: Request, res: Response) => {
  const file = req.file;
  let keep = false;
  try {
    const { company_fax, agreed: _agreed, ...doc } = parse(applicationSchema, req.body);
    if (!company_fax) {
      keep = await saveOnce(Application, {
        ...doc,
        agreed_at: new Date(),
        pitch_deck: file?.deckId ? { id: file.deckId, name: file.originalname.slice(0, 200), size: file.size } : null,
      });
    }
    received(res);
  } finally {
    if (!keep && file?.deckId) await removeDeck(file.deckId).catch((err) => req.log?.warn({ err }, "orphaned deck"));
  }
});
