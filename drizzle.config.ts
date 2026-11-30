import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url:
      process.env.DATABASE_URL ??
      "postgresql://parsory:parsory_local_dev_password@127.0.0.1:5442/parsory_dev",
  },
  verbose: true,
  strict: true,
});
