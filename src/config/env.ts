import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().default("file:./dev.db"),
  JWT_SECRET: z.string().min(8).default("assignment-dev-secret"),
  JWT_EXPIRES_IN: z.string().default("7d"),
  NIBSS_PROVIDER_MODE: z.enum(["mock", "live"]).default("mock"),
  NIBSS_BASE_URL: z.string().url().default("https://nibssbyphoenix.onrender.com"),
  NIBSS_API_KEY: z.string().optional(),
  NIBSS_API_SECRET: z.string().optional(),
  NIBSS_FINTECH_NAME: z.string().default("Ace Digital Bank"),
  NIBSS_FINTECH_EMAIL: z.string().email().default("you@example.com")
});

export const env = envSchema.parse(process.env);

