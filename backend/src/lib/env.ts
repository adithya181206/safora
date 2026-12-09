import fs from 'fs';
import path from 'path';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  FRONTEND_URL: z.string().min(1).default('http://localhost:5173'),
  GEMINI_API_KEY: z.string().optional(),
  FIREBASE_SERVICE_ACCOUNT_PATH: z.string().optional(),
  GOOGLE_APPLICATION_CREDENTIALS: z.string().optional(),
  FIREBASE_PROJECT_ID: z.string().optional(),
  FIREBASE_CLIENT_EMAIL: z.string().optional(),
  FIREBASE_PRIVATE_KEY: z.string().optional(),
  TRUST_PROXY: z.string().optional(),
});

export type AppEnv = z.infer<typeof envSchema>;

/**
 * Validates environment variables at startup and ensures Firebase Admin
 * credentials are configured (either via service account file or inline vars).
 */
export function validateEnv(): AppEnv {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }

  const env = parsed.data;
  const serviceAccountPath =
    env.FIREBASE_SERVICE_ACCOUNT_PATH || env.GOOGLE_APPLICATION_CREDENTIALS;
  const hasInlineCreds = Boolean(
    env.FIREBASE_PROJECT_ID && env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY
  );

  if (!serviceAccountPath && !hasInlineCreds) {
    throw new Error(
      'Firebase credentials missing. Set FIREBASE_SERVICE_ACCOUNT_PATH (or GOOGLE_APPLICATION_CREDENTIALS) ' +
        'or provide FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY.'
    );
  }

  if (serviceAccountPath) {
    const fromCwd = path.resolve(serviceAccountPath);
    const fromBackendRoot = path.resolve(__dirname, '../..', serviceAccountPath);
    if (!fs.existsSync(fromCwd) && !fs.existsSync(fromBackendRoot)) {
      throw new Error(`Firebase service account file not found at: ${fromCwd}`);
    }
  }

  return env;
}
