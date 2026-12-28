import { createServer } from "node:http";
import mongoose from "mongoose";
import { createApp } from "./app";
import { bootstrap } from "./bootstrap";
import { readEnv } from "./env";
import { allModels } from "./models";

const env = readEnv();
mongoose.set("strictQuery", true);

const server = createServer(createApp(env));
server.requestTimeout = 120_000; // a 20MB deck over a slow mobile connection
server.keepAliveTimeout = 65_000;
server.listen(env.PORT, "0.0.0.0", () => console.log(`API listening on port ${env.PORT}`));

// listen first, connect after: the platform sees a live service while Atlas wakes up
async function connect(attempt = 1): Promise<void> {
  try {
    await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10_000, maxPoolSize: 20 });
    await Promise.all(allModels.map((m) => m.createIndexes()));
    await bootstrap();
    console.log("MongoDB connected");
  } catch (err) {
    const wait = Math.min(30, 2 ** attempt);
    console.error(`MongoDB connection failed (${(err as Error).message}). Retrying in ${wait}s`);
    setTimeout(() => void connect(attempt + 1), wait * 1000);
  }
}
void connect();

function shutdown(signal: string) {
  console.log(`${signal}: finishing open requests`);
  server.close(() => void mongoose.disconnect().then(() => process.exit(0)));
  setTimeout(() => process.exit(1), 25_000).unref();
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
