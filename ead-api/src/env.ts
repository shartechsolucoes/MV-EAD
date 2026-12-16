import "dotenv/config";
import { z } from "zod";

export const env = z
  .object({
    DATABASE_URL_NEW: z.string().min(1),
    JWT_SECRET: z.string().min(32),
    PORT: z.coerce.number().default(3300),
    HOST: z.string().default("127.0.0.1"),
    SITE_URL: z.string().url().default("http://localhost:3000"),
    CORS_ORIGIN: z.string().default("http://localhost:3000"),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.coerce.number().default(587),
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
    MAIL_FROM: z.string().optional(),
    // Pasta com as fotos ({id}/{nome}), copiada de upload/files/image do PHP.
    IMAGES_DIR: z.string().optional(),
  })
  .parse(process.env);
