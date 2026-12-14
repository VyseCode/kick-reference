import { z } from "zod";

const envSchema = z.object({
  MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4002),
});

export type Env = z.infer<typeof envSchema>;

let cached: Env | null = null;

export function env(): Env {
  if (!cached) {
    cached = envSchema.parse({
      MONGODB_URI: process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/kick_ref",
      JWT_SECRET: process.env.JWT_SECRET ?? "streamly-dev-secret-change-me-0123456789",
      PORT: process.env.PORT ?? "4002",
    });
  }
  return cached;
}

export function jwtSecret(): Uint8Array {
  return new TextEncoder().encode(env().JWT_SECRET);
}
