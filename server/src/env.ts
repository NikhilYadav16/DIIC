import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z.string().min(1, "Set MONGODB_URI to your MongoDB connection string"),
  JWT_SECRET: z.string().min(32, "Set JWT_SECRET to at least 32 random characters (openssl rand -hex 32)"),
  SITE_ORIGINS: z.string().default("http://localhost:5173")
    .transform((v) => v.split(",").map((s) => s.trim().replace(/\/$/, "")).filter(Boolean)),
  BEHIND_PROXY: z.stringbool().default(false),
  LOG_LEVEL: z.string().default("info"),
});

export type Env = z.output<typeof schema>;

export function readEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    console.error("The server cannot start:");
    for (const i of parsed.error.issues) console.error(`  ${i.path.join(".")}: ${i.message}`);
    process.exit(1);
  }
  return parsed.data;
}
