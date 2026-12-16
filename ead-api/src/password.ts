import bcrypt from "bcryptjs";
import { createHash, timingSafeEqual } from "node:crypto";

export const hashPassword = (password: string) => bcrypt.hash(password, 12);

export const isLegacyHash = (hash: string) => !hash.startsWith("$2");

// Formato do PHP: strrev(md5($senha)).
function legacyHash(password: string) {
  return createHash("md5").update(password).digest("hex").split("").reverse().join("");
}

export async function verifyPassword(password: string, hash: string) {
  if (!hash) return false;
  if (!isLegacyHash(hash)) return bcrypt.compare(password, hash);

  const expected = Buffer.from(hash);
  const actual = Buffer.from(legacyHash(password));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
