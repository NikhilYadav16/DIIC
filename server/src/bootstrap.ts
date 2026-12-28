import mongoose from "mongoose";
import { DEFAULT_SESSIONS, loginSchema } from "@diic/shared";
import { hashPassword } from "./lib/passwords";
import { Admin, Session } from "./models";

/** First-run setup. Safe on every start and with several instances starting together. */
export async function bootstrap(source: NodeJS.ProcessEnv = process.env) {
  // a marker, not a count: if the team deletes every session, they stay deleted
  const meta = mongoose.connection.db!.collection<{ _id: string; at: Date }>("meta");
  const claimed = await meta.updateOne({ _id: "sessions-loaded" }, { $setOnInsert: { at: new Date() } }, { upsert: true });
  if (claimed.upsertedCount) await Session.insertMany(DEFAULT_SESSIONS);

  if (source.ADMIN_EMAIL && source.ADMIN_PASSWORD && !(await Admin.exists({}))) {
    const ok = loginSchema.safeParse({ email: source.ADMIN_EMAIL, password: source.ADMIN_PASSWORD });
    if (!ok.success || source.ADMIN_PASSWORD.length < 12) {
      console.error("First admin not created: ADMIN_EMAIL must be valid and ADMIN_PASSWORD at least 12 characters.");
      return;
    }
    await Admin.updateOne({ email: ok.data.email }, { $setOnInsert: { password: await hashPassword(ok.data.password) } }, { upsert: true });
    console.log(`Created the first admin: ${ok.data.email}`);
  }
}
