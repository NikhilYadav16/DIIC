import { z } from "zod";

/*
 * One set of rules for the browser and the API. The client shows these messages next to
 * the field; the server runs the same schema again because the client cannot be trusted.
 */

const required = (message: string, max = 200) => z.string().trim().min(1, message).max(max, `Keep this under ${max} characters`);
const optional = (max = 200) => z.string().trim().max(max, `Keep this under ${max} characters`).default("");
const email = (empty: string, invalid: string) =>
  z.string().trim().min(1, empty).max(254, invalid).regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, invalid).transform((v) => v.toLowerCase());
/** People type "linkedin.com/in/me", so the https:// is added for them. */
const optionalUrl = z.string().trim().max(300).default("")
  .transform((v) => (v && !/^https?:\/\//i.test(v) ? `https://${v}` : v))
  .refine((v) => !v || /^https?:\/\/[^\s./]+\.[^\s]+$/i.test(v), "Enter a web address, for example https://yourstartup.com");

/* ------------------------------------------------------------------ public */

export const INDUSTRIES = [
  "AgriTech", "Clean Energy", "E-commerce", "EdTech", "FinTech",
  "FoodTech", "HealthTech", "Logistics", "Manufacturing", "Media & Entertainment",
  "Real Estate", "Social Impact", "SaaS / Software", "Other",
] as const;
export const STAGES = ["Idea", "MVP", "Early Revenue", "Scaling"] as const;
export const NETWORK_ROLES = ["Mentor", "Investor / Angel", "Ecosystem Partner", "Corporate Innovator"] as const;
export const EVENT_TYPES = ["Workshop", "Hackathon", "Pitch Competition", "Conference", "Masterclass"] as const;

export const MAX_DECK_BYTES = 20 * 1024 * 1024;

export const founderSchema = z.object({
  full_name: required("Full name is required", 120),
  email: email("Email is required", "Enter a valid email address"),
  phone: required("Phone number is required", 30),
  linkedin: optionalUrl,
});
export const startupSchema = z.object({
  startup_name: required("Startup name is required", 160),
  stage: z.enum(STAGES, "Please select a stage"),
  industry: z.enum(INDUSTRIES, "Please select an industry"),
  team_size: required("Team size is required", 40),
  website: optionalUrl,
});
export const productSchema = z.object({
  problem: required("Problem statement is required", 3000),
  solution: required("Solution description is required", 3000),
  usp: required("Unique value proposition is required", 3000),
  market: required("Target market is required", 3000),
});
export const tractionSchema = z.object({
  users: required("Please describe your current users/customers", 500),
  revenue: optional(300),
  funding: optional(500),
});
export const finalSchema = z.object({
  reason: required("Please tell us why you want to join DIIC", 3000),
  agreed: z.union([z.boolean(), z.stringbool()]).refine((v) => v === true, "You must agree to the terms to proceed"),
});
/** One schema per step of the form, in order. */
export const applicationSteps = [founderSchema, startupSchema, productSchema, tractionSchema, finalSchema] as const;

const submission = {
  /** Generated once per form, so retrying on a poor connection never files it twice. */
  submission_id: z.uuid(),
  /** Hidden from people; bots fill it in. */
  company_fax: z.string().max(200).default(""),
};

export const applicationSchema = z.object({
  ...founderSchema.shape, ...startupSchema.shape, ...productSchema.shape,
  ...tractionSchema.shape, ...finalSchema.shape, ...submission,
});

export const contactSchema = z.object({
  name: required("Name is required.", 120),
  email: email("Email is required.", "Please enter a valid email address."),
  subject: optional(200),
  message: required("Message is required.", 5000),
  ...submission,
});

export const networkSchema = z.object({
  full_name: required("Full name is required", 120),
  email: email("Email is required", "Enter a valid email"),
  phone: optional(30),
  organization: optional(200),
  role: z.enum(NETWORK_ROLES, "Please select a role"),
  message: optional(3000),
  ...submission,
});

/* ------------------------------------------------------------------- admin */

export const loginSchema = z.object({
  email: email("Enter your email", "Enter a valid email address"),
  password: z.string().min(1, "Enter your password").max(200),
});

export const announcementSchema = z.object({
  title: required("Give the announcement a title", 200),
  content: optional(5000),
  published: z.boolean().default(true),
});

export const eventSchema = z.object({
  title: required("Give the event a title", 200),
  description: required("Add a short description", 2000),
  type: z.enum(EVENT_TYPES, "Choose an event type"),
  starts_at: z.iso.datetime({ offset: true, error: "Choose a start date and time" }),
  ends_at: z.iso.datetime({ offset: true, error: "Choose an end date and time" }),
  location: required("Add a location", 200),
  seats: optional(80),
  published: z.boolean().default(true),
}).refine((e) => e.ends_at >= e.starts_at, { path: ["ends_at"], message: "The event cannot end before it starts" });

export const sessionSchema = z.object({
  title: required("Give the session a title", 200),
  date: required("Add the dates as they should appear", 80),
  format: required("Add a format, for example Hybrid", 60),
  seats: optional(60),
  position: z.coerce.number().int().min(0).max(999).default(0),
  published: z.boolean().default(true),
});

export const APPLICATION_STATUSES = ["new", "in review", "shortlisted", "accepted", "declined"] as const;
export const MESSAGE_STATUSES = ["new", "handled"] as const;
export const applicationStatusSchema = z.object({ status: z.enum(APPLICATION_STATUSES) });
export const messageStatusSchema = z.object({ status: z.enum(MESSAGE_STATUSES) });

/* ------------------------------------------------------------------- types */

export type ApplicationInput = z.input<typeof applicationSchema>;
export type ContactInput = z.input<typeof contactSchema>;
export type NetworkInput = z.input<typeof networkSchema>;

interface Stored { id: string; created_at: string; updated_at: string }
export type Announcement = Stored & z.output<typeof announcementSchema>;
export type DiicEvent = Stored & z.output<typeof eventSchema>;
export type Session = Stored & z.output<typeof sessionSchema>;
export type ContactMessage = Stored & Omit<z.output<typeof contactSchema>, "company_fax"> & { status: (typeof MESSAGE_STATUSES)[number] };
export type NetworkMember = Stored & Omit<z.output<typeof networkSchema>, "company_fax"> & { status: (typeof MESSAGE_STATUSES)[number] };
export type Application = Stored & Omit<z.output<typeof applicationSchema>, "company_fax" | "agreed"> & {
  status: (typeof APPLICATION_STATUSES)[number];
  pitch_deck: { id: string; name: string; size: number } | null;
};

export interface Page<T> { items: T[]; page: number; pages: number; total: number }
export interface ApiError { error: string; fields?: Record<string, string> }

/** First message for each invalid field, in the shape forms want. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}

/** Sessions listed on the previous site. The API seeds from these; the client shows them until it answers. */
export const DEFAULT_SESSIONS = [
  { title: "Startup Fundamentals Bootcamp", date: "May 10–June 7, 2025", format: "Hybrid", seats: "40 Seats", position: 0, published: true },
  { title: "Fundraising for Founders", date: "May 24–25, 2025", format: "In-Person", seats: "30 Seats", position: 1, published: true },
  { title: "Smart Delhi Hackathon 2025", date: "June 15–17, 2025", format: "In-Person", seats: "200 Participants", position: 2, published: true },
];
