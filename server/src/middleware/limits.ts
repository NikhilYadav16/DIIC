import { rateLimit, type Options, type Store } from "express-rate-limit";
import { RateLimit } from "../models";

/** Counts in MongoDB instead of process memory, so the limit is the same on every instance. */
class MongoStore implements Store {
  localKeys = false;
  private windowMs = 60_000;
  constructor(public prefix: string) {}
  init(o: Options) { this.windowMs = o.windowMs; }
  async increment(key: string) {
    const _id = `${this.prefix}:${key}`;
    const now = new Date();
    const live = await RateLimit.findOneAndUpdate({ _id, reset_at: { $gt: now } }, { $inc: { hits: 1 } }, { returnDocument: "after" });
    if (live) return { totalHits: live.hits, resetTime: live.reset_at };
    const reset_at = new Date(now.getTime() + this.windowMs);
    await RateLimit.updateOne({ _id }, { $set: { hits: 1, reset_at } }, { upsert: true });
    return { totalHits: 1, resetTime: reset_at };
  }
  async decrement(key: string) { await RateLimit.updateOne({ _id: `${this.prefix}:${key}` }, { $inc: { hits: -1 } }); }
  async resetKey(key: string) { await RateLimit.deleteOne({ _id: `${this.prefix}:${key}` }); }
}

/*
 * Behind Vercel and Render the visitor is the first address in X-Forwarded-For, which a
 * direct caller could forge. That is acceptable for slowing down form spam; sign-in is also
 * limited per account below, which no header can get around.
 */
const validate = { trustProxy: false };

const limit = (name: string, minutes: number, max: number, error: string, keyGenerator?: Options["keyGenerator"]) =>
  rateLimit({
    validate, ...(keyGenerator && { keyGenerator }),
    windowMs: minutes * 60_000, limit: max, standardHeaders: "draft-7", legacyHeaders: false,
    store: new MongoStore(name), passOnStoreError: true, message: { error },
  });

export const formLimit = limit("form", 15, 12, "Too many submissions from this connection. Please try again in 15 minutes.");
const tooMany = "Too many sign-in attempts. Please try again in 15 minutes.";
export const loginLimit = [
  limit("login-ip", 15, 10, tooMany),
  limit("login-account", 15, 20, tooMany, (req) => String(req.body?.email ?? "").trim().toLowerCase().slice(0, 254)),
];
/** A cheap per-instance ceiling for everything else. */
export const generalLimit = rateLimit({
  validate,
  windowMs: 60_000, limit: 300, standardHeaders: "draft-7", legacyHeaders: false,
  message: { error: "Too many requests. Please slow down." },
});
