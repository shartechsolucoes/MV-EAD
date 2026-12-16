import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { Prisma } from "@prisma/client";
import type { FastifyInstance, FastifyReply } from "fastify";
import { z } from "zod";
import { db } from "../db";
import { env } from "../env";
import { hashPassword, verifyPassword } from "../password";
import { requireAdmin } from "./admin";

import { formatPhone } from "../phone";

const optional = (max: number) => z.string().trim().max(max).nullable().optional();

// Sem tipo de conta nem status: só o painel admin altera esses campos.
const profileSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    email: z.string().trim().toLowerCase().email().max(160),
    sex: z.number().int().min(1).max(2).nullable(),
    birthday: z.coerce.date().nullable(),
    cpf: optional(16),
    phone: optional(19).transform((v) => (v === undefined ? v : formatPhone(v))),
    cell: optional(16).transform((v) => (v === undefined ? v : formatPhone(v))),
    address: optional(200),
    addressNumber: optional(10),
    district: optional(200),
    cep: optional(12),
    complement: optional(200),
    city: optional(50),
    stateId: z.string().length(2).nullable(),
    store: optional(200),
  })
  .partial()
  .strict();

const passwordSchema = z.object({ currentPassword: z.string().min(1).max(200), newPassword: z.string().min(6).max(72) });

const profileSelect = {
  id: true,
  username: true,
  name: true,
  email: true,
  sex: true,
  birthday: true,
  cpf: true,
  phone: true,
  cell: true,
  address: true,
  addressNumber: true,
  district: true,
  cep: true,
  complement: true,
  city: true,
  stateId: true,
  store: true,
  imageId: true,
} as const;

export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;

/** Tipo real da imagem pelos primeiros bytes; não confia no content-type enviado. */
export function photoExtension(data: Buffer) {
  if (data.length > 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return ".jpg";
  if (data.length > 8 && data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return ".png";
  if (data.length > 12 && data.toString("ascii", 0, 4) === "RIFF" && data.toString("ascii", 8, 12) === "WEBP") return ".webp";
  return null;
}

const photoLimit = { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } };

// Grava em {IMAGES_DIR}/{id}/foto.ext, igual às outras imagens, e troca a da conta.
async function savePhoto(accountId: number, body: unknown, reply: FastifyReply) {
  if (!env.IMAGES_DIR) return reply.code(503).send({ error: "Envio de fotos indisponível no momento." });
  const data = Buffer.isBuffer(body) ? body : null;
  const ext = data && photoExtension(data);
  if (!data || !ext) return reply.code(422).send({ error: "Envie uma imagem JPG, PNG ou WebP de até 2 MB." });

  const image = await db.image.create({ data: { name: `foto${ext}`, legend: "Foto do perfil", accountId }, select: { id: true } });
  const dir = path.join(path.resolve(env.IMAGES_DIR), String(image.id));
  try {
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, `foto${ext}`), data);
  } catch (error) {
    await db.image.delete({ where: { id: image.id } });
    await rm(dir, { recursive: true, force: true });
    throw error;
  }

  const previous = await db.account.findUniqueOrThrow({ where: { id: accountId }, select: { imageId: true } });
  await db.$transaction([
    db.account.update({ where: { id: accountId }, data: { imageId: image.id } }),
    // A foto antiga sai do ar; o arquivo fica, como nas outras imagens desativadas.
    ...(previous.imageId ? [db.image.updateMany({ where: { id: previous.imageId, legend: "Foto do perfil" }, data: { active: false } })] : []),
  ]);
  return { imageId: image.id };
}

async function removePhoto(accountId: number) {
  const previous = await db.account.findUniqueOrThrow({ where: { id: accountId }, select: { imageId: true } });
  if (previous.imageId) {
    await db.$transaction([
      db.account.update({ where: { id: accountId }, data: { imageId: null } }),
      db.image.updateMany({ where: { id: previous.imageId, legend: "Foto do perfil" }, data: { active: false } }),
    ]);
  }
  return { imageId: null };
}

export async function accountRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);
  // A foto chega como o próprio arquivo no corpo (sem multipart). Vale só para as rotas deste módulo.
  app.addContentTypeParser(["image/jpeg", "image/png", "image/webp"], { parseAs: "buffer", bodyLimit: PHOTO_MAX_BYTES }, (_req, body, done) => done(null, body));

  app.get("/me", async (req) => ({
    account: await db.account.findUnique({ where: { id: Number(req.user.sub) }, select: profileSelect }),
  }));

  app.patch("/me", async (req, reply) => {
    const data = profileSchema.parse(req.body);
    try {
      return { account: await db.account.update({ where: { id: Number(req.user.sub) }, data, select: profileSelect }) };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        return reply.code(409).send({ error: "Este e-mail já está em uso.", field: "email" });
      }
      throw error;
    }
  });

  app.post("/me/password", { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } }, async (req, reply) => {
    const { currentPassword, newPassword } = passwordSchema.parse(req.body);
    const id = Number(req.user.sub);

    const account = await db.account.findUniqueOrThrow({ where: { id }, select: { passwordHash: true } });
    if (!(await verifyPassword(currentPassword, account.passwordHash))) {
      return reply.code(401).send({ error: "Senha atual incorreta." });
    }

    await db.account.update({ where: { id }, data: { passwordHash: await hashPassword(newPassword) } });
    return { message: "Senha alterada com sucesso." };
  });

  app.put("/me/photo", photoLimit, async (req, reply) => savePhoto(Number(req.user.sub), req.body, reply));
  app.delete("/me/photo", async (req) => removePhoto(Number(req.user.sub)));
}

// Foto de qualquer conta, pelo painel.
export async function adminPhotoRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);
  app.addHook("preHandler", requireAdmin);
  app.addContentTypeParser(["image/jpeg", "image/png", "image/webp"], { parseAs: "buffer", bodyLimit: PHOTO_MAX_BYTES }, (_req, body, done) => done(null, body));

  const target = async (params: unknown) => {
    const { id } = z.object({ id: z.coerce.number().int().positive() }).parse(params);
    return (await db.account.findUnique({ where: { id }, select: { id: true } }))?.id;
  };

  app.put("/admin/accounts/:id/photo", async (req, reply) => {
    const id = await target(req.params);
    return id ? savePhoto(id, req.body, reply) : reply.code(404).send({ error: "Conta não encontrada." });
  });

  app.delete("/admin/accounts/:id/photo", async (req, reply) => {
    const id = await target(req.params);
    return id ? removePhoto(id) : reply.code(404).send({ error: "Conta não encontrada." });
  });
}
