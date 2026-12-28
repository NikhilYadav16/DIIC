import { Schema, model, type InferSchemaType } from "mongoose";
import { APPLICATION_STATUSES, EVENT_TYPES, INDUSTRIES, MESSAGE_STATUSES, NETWORK_ROLES, STAGES } from "@diic/shared";

const options = {
  timestamps: { createdAt: "created_at", updatedAt: "updated_at" },
  toJSON: {
    versionKey: false,
    transform: (_: unknown, ret: Record<string, unknown>) => {
      ret.id = String(ret._id);
      delete ret._id;
      return ret;
    },
  },
} as const;

const text = { type: String, default: "" };
const need = { type: String, required: true };
const submissionId = { type: String, required: true, unique: true };

const announcement = new Schema({ title: need, content: text, published: { type: Boolean, default: true } }, options);
announcement.index({ published: 1, created_at: -1 });

const event = new Schema({
  title: need, description: need, type: { type: String, enum: EVENT_TYPES, required: true },
  starts_at: { type: Date, required: true }, ends_at: { type: Date, required: true },
  location: need, seats: text, published: { type: Boolean, default: true },
}, options);
event.index({ published: 1, ends_at: 1 });

const session = new Schema({
  title: need, date: need, format: need, seats: text,
  position: { type: Number, default: 0 }, published: { type: Boolean, default: true },
}, options);
session.index({ published: 1, position: 1 });

const contact = new Schema({
  submission_id: submissionId, name: need, email: need, subject: text, message: need,
  status: { type: String, enum: MESSAGE_STATUSES, default: "new" },
}, options);
contact.index({ status: 1, created_at: -1 });

const network = new Schema({
  submission_id: submissionId, full_name: need, email: need, phone: text, organization: text,
  role: { type: String, enum: NETWORK_ROLES, required: true }, message: text,
  status: { type: String, enum: MESSAGE_STATUSES, default: "new" },
}, options);
network.index({ status: 1, created_at: -1 });

const application = new Schema({
  submission_id: submissionId,
  full_name: need, email: need, phone: need, linkedin: text,
  startup_name: need, stage: { type: String, enum: STAGES, required: true },
  industry: { type: String, enum: INDUSTRIES, required: true }, team_size: need, website: text,
  problem: need, solution: need, usp: need, market: need,
  users: need, revenue: text, funding: text, reason: need,
  agreed_at: { type: Date, required: true },
  pitch_deck: { type: new Schema({ id: need, name: need, size: { type: Number, required: true } }, { _id: false }), default: null },
  status: { type: String, enum: APPLICATION_STATUSES, default: "new" },
}, options);
application.index({ status: 1, created_at: -1 });

const admin = new Schema({ email: { type: String, required: true, unique: true }, password: need }, options);

// shared by every API instance, so limits hold when the service is scaled out
const rateLimit = new Schema({ _id: { type: String }, hits: { type: Number, default: 0 }, reset_at: { type: Date, required: true } }, { versionKey: false });
rateLimit.index({ reset_at: 1 }, { expireAfterSeconds: 0 });

export const Announcement = model("Announcement", announcement);
export const Event = model("Event", event);
export const Session = model("Session", session);
export const ContactMessage = model("ContactMessage", contact);
export const NetworkMember = model("NetworkMember", network);
export const Application = model("Application", application);
export const Admin = model("Admin", admin);
export const RateLimit = model("RateLimit", rateLimit);
export type AdminRecord = InferSchemaType<typeof admin>;

export const allModels = [Announcement, Event, Session, ContactMessage, NetworkMember, Application, Admin, RateLimit];
