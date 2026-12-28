import { defineConfig } from "tsup";

export default defineConfig({
  entry: { index: "src/index.ts", "create-admin": "src/scripts/create-admin.ts" },
  format: "esm",
  target: "node20",
  clean: true,
  sourcemap: true,
  // the shared package is TypeScript source, so it is bundled; everything else stays in node_modules
  noExternal: ["@diic/shared"],
});
