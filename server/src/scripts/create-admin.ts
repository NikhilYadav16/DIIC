import { createInterface } from "node:readline/promises";
import mongoose from "mongoose";
import { loginSchema } from "@diic/shared";
import { hashPassword } from "../lib/passwords";
import { Admin } from "../models";

const uri = process.env.MONGODB_URI;
if (!uri) throw new Error("Set MONGODB_URI first");

let email = process.env.ADMIN_EMAIL ?? "";
let password = process.env.ADMIN_PASSWORD ?? "";
if (!email || !password) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  email ||= await rl.question("Admin email: ");
  password ||= await rl.question("Password (12 characters or more, shown as you type): ");
  rl.close();
}
const parsed = loginSchema.safeParse({ email, password });
if (!parsed.success || password.length < 12) {
  console.error("Use a valid email and a password of at least 12 characters.");
  process.exit(1);
}
await mongoose.connect(uri);
await Admin.updateOne({ email: parsed.data.email }, { $set: { password: await hashPassword(password) } }, { upsert: true });
console.log(`${parsed.data.email} can now sign in at /admin.`);
await mongoose.disconnect();
