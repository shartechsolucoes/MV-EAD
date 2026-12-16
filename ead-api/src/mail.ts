import nodemailer from "nodemailer";
import { env } from "./env";

// Sem SMTP configurado, retorna false para quem chamou registrar a falha.
export async function sendMail(to: string, subject: string, text: string): Promise<boolean> {
  if (!env.SMTP_HOST || !env.MAIL_FROM) return false;

  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
  });
  await transport.sendMail({ from: env.MAIL_FROM, to, subject, text });
  return true;
}
