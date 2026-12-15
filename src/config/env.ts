import { z } from "zod";

const emptyToUndefined = (v: unknown) => (v === "" ? undefined : v);

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3333),
  CORS_ORIGIN: z.string().default("*"),

  GEMINI_API_KEY: z.string().min(1, "GEMINI_API_KEY é obrigatória"),
  GEMINI_MODEL: z.preprocess(emptyToUndefined, z.string().default("gemini-3.5-flash-lite")),

  FIREBASE_PROJECT_ID: z.preprocess(emptyToUndefined, z.string().optional()),
  FIREBASE_CLIENT_EMAIL: z.preprocess(emptyToUndefined, z.string().optional()),
  FIREBASE_PRIVATE_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
});

const parsed = EnvSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("❌ Variáveis de ambiente inválidas:");
  console.error(z.prettifyError(parsed.error));
  process.exit(1);
}

export const env = parsed.data;

/** Lista de origens do CORS: `true` libera qualquer origem. */
export const corsOrigins: true | string[] =
  env.CORS_ORIGIN.trim() === "*"
    ? true
    : env.CORS_ORIGIN.split(",").map((o) => o.trim()).filter(Boolean);
