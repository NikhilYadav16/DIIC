import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { MAX_DECK_BYTES } from "@diic/shared";
import { createApp } from "../src/app";
import { bootstrap } from "../src/bootstrap";
import { readEnv } from "../src/env";
import { hashPassword } from "../src/lib/passwords";
import { Admin, Announcement, Application, ContactMessage, Event, NetworkMember, RateLimit, Session, allModels } from "../src/models";

/* Uses MONGO_TEST_URI if set, otherwise downloads and starts a throwaway MongoDB. */
let stop = async () => {};
const env = readEnv({ NODE_ENV: "test", MONGODB_URI: "unused", JWT_SECRET: "x".repeat(40), SITE_ORIGINS: "https://diic.example" });
const app = createApp(env);
const admin = request.agent(app);

beforeAll(async () => {
  let uri = process.env.MONGO_TEST_URI;
  if (!uri) {
    const { MongoMemoryServer } = await import("mongodb-memory-server-core");
    const server = await MongoMemoryServer.create();
    uri = server.getUri("diic_test");
    stop = async () => { await server.stop(); };
  }
  await mongoose.connect(uri);
  for (const m of allModels) { await (m as mongoose.Model<any>).deleteMany({}); await m.createIndexes(); }
  await Admin.create({ email: "team@diic.example", password: await hashPassword("a long test password") });
  await admin.post("/api/auth/login").send({ email: "Team@DIIC.example ", password: "a long test password" }).expect(200);
});
afterAll(async () => { await mongoose.disconnect(); await stop(); });
beforeEach(async () => { await RateLimit.deleteMany({}); });

const application = () => ({
  submission_id: randomUUID(), full_name: "Asha Rao", email: "asha@startup.in", phone: "+91 98765 43210", linkedin: "",
  startup_name: "AgroMind", stage: "MVP", industry: "AgriTech", team_size: "3", website: "",
  problem: "p", solution: "s", usp: "u", market: "m", users: "None yet", revenue: "", funding: "", reason: "Mentorship", agreed: "true",
});
const pdf = Buffer.concat([Buffer.from("%PDF-1.7\n"), Buffer.alloc(300_000, 7)]);
const deckCount = () => mongoose.connection.db!.collection("pitch_decks.files").countDocuments();

describe("contact and network forms", () => {
  it("stores a message and normalises the email", async () => {
    await request(app).post("/api/contact").send({ submission_id: randomUUID(), name: " Asha ", email: "ASHA@x.in", message: "Hello" }).expect(201);
    expect(await ContactMessage.findOne({ email: "asha@x.in" }).lean()).toMatchObject({ name: "Asha", status: "new" });
  });
  it("names each field that needs fixing", async () => {
    const r = await request(app).post("/api/contact").send({ submission_id: randomUUID(), name: "", email: "nope", message: "" }).expect(422);
    expect(r.body.fields).toEqual({ name: "Name is required.", email: "Please enter a valid email address.", message: "Message is required." });
  });
  it("files a retried submission once", async () => {
    const body = { submission_id: randomUUID(), full_name: "Dev", email: "dev@x.in", role: "Mentor" };
    await request(app).post("/api/network").send(body).expect(201);
    await request(app).post("/api/network").send(body).expect(201);
    expect(await NetworkMember.countDocuments({ submission_id: body.submission_id })).toBe(1);
  });
  it("quietly drops bots that fill the hidden field", async () => {
    const submission_id = randomUUID();
    await request(app).post("/api/contact").send({ submission_id, name: "b", email: "b@b.co", message: "x", company_fax: "1" }).expect(201);
    expect(await ContactMessage.countDocuments({ submission_id })).toBe(0);
  });
  it("cannot be used to inject query operators", async () => {
    await request(app).post("/api/auth/login").send({ email: { $gt: "" }, password: { $gt: "" } }).expect(422);
  });
  it("limits repeated submissions", async () => {
    const send = () => request(app).post("/api/contact").send({});
    for (let i = 0; i < 12; i++) await send().expect(422);
    await send().expect(429);
  });
});

describe("applications", () => {
  it("accepts a PDF deck and lets only admins download it", async () => {
    const body = application();
    await request(app).post("/api/applications").field(body).attach("pitch_deck", pdf, { filename: "deck.pdf", contentType: "application/pdf" }).expect(201);
    const doc = (await Application.findOne({ submission_id: body.submission_id }))!;
    expect(doc.pitch_deck).toMatchObject({ name: "deck.pdf", size: pdf.length });
    await request(app).get(`/api/admin/applications/${doc.id}/deck`).expect(401);
    const r = await admin.get(`/api/admin/applications/${doc.id}/deck`).buffer(true).parse((res, cb) => {
      const parts: Buffer[] = []; res.on("data", (c: Buffer) => parts.push(c)); res.on("end", () => cb(null, Buffer.concat(parts)));
    }).expect(200);
    expect(r.body.equals(pdf)).toBe(true);
    await admin.delete(`/api/admin/applications/${doc.id}`).expect(204);
    expect(await deckCount()).toBe(0);
  });
  it("works without a deck", async () => {
    const body = { ...application(), linkedin: "linkedin.com/in/asha" };
    await request(app).post("/api/applications").field(body).expect(201);
    expect((await Application.findOne({ submission_id: body.submission_id }))!.linkedin).toBe("https://linkedin.com/in/asha");
  });
  it("rejects a renamed file that is not a PDF", async () => {
    const r = await request(app).post("/api/applications").field(application())
      .attach("pitch_deck", Buffer.from("MZ not a pdf at all"), { filename: "deck.pdf", contentType: "application/pdf" }).expect(422);
    expect(r.body.fields.pitch_deck).toBe("Please upload a PDF file only.");
  });
  it("rejects a deck over 20MB and leaves nothing behind", async () => {
    const big = Buffer.concat([Buffer.from("%PDF-1.7"), Buffer.alloc(MAX_DECK_BYTES + 10)]);
    await request(app).post("/api/applications").field(application()).attach("pitch_deck", big, { filename: "big.pdf", contentType: "application/pdf" }).expect(413);
    expect(await deckCount()).toBe(0);
  });
  it("removes the deck when the form itself is invalid", async () => {
    const r = await request(app).post("/api/applications").field({ ...application(), agreed: "false" })
      .attach("pitch_deck", pdf, { filename: "deck.pdf", contentType: "application/pdf" }).expect(422);
    expect(r.body.fields).toEqual({ agreed: "You must agree to the terms to proceed" });
    expect(await deckCount()).toBe(0);
  });
});

describe("published content", () => {
  it("shows only published announcements, newest first, in pages", async () => {
    for (const title of ["One", "Two", "Three"]) await admin.post("/api/admin/announcements").send({ title }).expect(201);
    await admin.post("/api/admin/announcements").send({ title: "Draft", published: false }).expect(201);
    const r = await request(app).get("/api/announcements?limit=2").expect(200);
    expect(r.body.items.map((a: { title: string }) => a.title)).toEqual(["Three", "Two"]);
    expect(r.body).toMatchObject({ total: 3, pages: 2 });
    expect(r.headers["cache-control"]).toContain("max-age=60");
  });
  it("splits events into upcoming and past", async () => {
    const at = (days: number) => new Date(Date.now() + days * 864e5).toISOString();
    const base = { description: "d", type: "Workshop", location: "Delhi" };
    await admin.post("/api/admin/events").send({ ...base, title: "Next", starts_at: at(2), ends_at: at(3) }).expect(201);
    await admin.post("/api/admin/events").send({ ...base, title: "Gone", starts_at: at(-3), ends_at: at(-2) }).expect(201);
    await admin.post("/api/admin/events").send({ ...base, title: "Backwards", starts_at: at(3), ends_at: at(2) }).expect(422);
    expect((await request(app).get("/api/events")).body.items.map((e: { title: string }) => e.title)).toEqual(["Next"]);
    expect((await request(app).get("/api/events?when=past")).body.items.map((e: { title: string }) => e.title)).toEqual(["Gone"]);
    expect((await request(app).get("/api/events?type=Hackathon")).body.total).toBe(0);
  });
  it("edits and deletes", async () => {
    const { id } = (await Announcement.findOne({ title: "Two" }))!;
    await admin.put(`/api/admin/announcements/${id}`).send({ title: "Two, edited" }).expect(200);
    await admin.delete(`/api/admin/announcements/${id}`).expect(204);
    await admin.delete(`/api/admin/announcements/${id}`).expect(404);
    await admin.put("/api/admin/announcements/not-an-id").send({ title: "x" }).expect(404);
  });
});

describe("first run", () => {
  it("loads the previous site's sessions once and never brings deleted ones back", async () => {
    await mongoose.connection.db!.collection("meta").deleteMany({});
    await Promise.all([bootstrap({}), bootstrap({})]);
    expect((await request(app).get("/api/sessions")).body.items).toHaveLength(3);
    await Session.deleteMany({});
    await bootstrap({});
    expect(await Session.countDocuments()).toBe(0);
  });
  it("does not add an admin when one already exists", async () => {
    await bootstrap({ ADMIN_EMAIL: "other@diic.example", ADMIN_PASSWORD: "another long password" });
    expect(await Admin.countDocuments()).toBe(1);
  });
});

describe("admin access", () => {
  it("is closed to visitors", async () => {
    for (const p of ["summary", "applications", "messages", "network", "events"]) await request(app).get(`/api/admin/${p}`).expect(401);
    await request(app).post("/api/admin/events").send({}).expect(401);
    expect(await Event.countDocuments({ title: "x" })).toBe(0);
  });
  it("gives the same answer for a wrong password and an unknown email", async () => {
    const a = await request(app).post("/api/auth/login").send({ email: "team@diic.example", password: "wrong" }).expect(401);
    const b = await request(app).post("/api/auth/login").send({ email: "who@diic.example", password: "wrong" }).expect(401);
    expect(a.body).toEqual(b.body);
  });
  it("sets a cookie scripts cannot read", async () => {
    const r = await request(app).post("/api/auth/login").send({ email: "team@diic.example", password: "a long test password" });
    expect(r.headers["set-cookie"][0]).toMatch(/HttpOnly.*SameSite=Strict/);
  });
  it("refuses writes sent from another site", async () => {
    await admin.post("/api/admin/announcements").set("Origin", "https://evil.example").send({ title: "x" }).expect(403);
    await admin.post("/api/admin/announcements").set("Origin", "https://diic.example").send({ title: "ok" }).expect(201);
  });
  it("ends sessions when the admin is removed", async () => {
    await admin.get("/api/auth/me").expect(200);
    await Admin.deleteMany({});
    await admin.get("/api/auth/me").expect(401);
  });
});
