import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { env } from "./env";

// Código público do certificado: aluno e curso em base 36 mais uma assinatura, para não dar
// para adivinhar o de outra pessoa. Usa os ids de aluno e curso, que a importação preserva.
// Trocar o JWT_SECRET invalida os links já compartilhados.
const key = createHash("sha256").update(`certificate:${env.JWT_SECRET}`).digest();
const sign = (accountId: number, courseId: number) =>
  createHmac("sha256", key).update(`${accountId}.${courseId}`).digest("base64url").slice(0, 12);

export const certificateCode = (accountId: number, courseId: number) =>
  `${accountId.toString(36)}-${courseId.toString(36)}-${sign(accountId, courseId)}`;

export function parseCertificateCode(code: string) {
  const m = /^([0-9a-z]{1,10})-([0-9a-z]{1,10})-([\w-]{12})$/.exec(code);
  if (!m) return null;
  const accountId = parseInt(m[1], 36);
  const courseId = parseInt(m[2], 36);
  if (!Number.isSafeInteger(accountId) || !Number.isSafeInteger(courseId)) return null;
  const ok = timingSafeEqual(Buffer.from(m[3]), Buffer.from(sign(accountId, courseId)));
  return ok ? { accountId, courseId } : null;
}
