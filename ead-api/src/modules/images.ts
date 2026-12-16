import { createReadStream } from "node:fs";
import { mkdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { db } from "../db";
import { env } from "../env";
import { PHOTO_MAX_BYTES, photoExtension } from "./account";
import { requireAdmin } from "./admin";

const idParam = z.object({ id: z.coerce.number().int().positive() });
const TYPES: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".gif": "image/gif", ".webp": "image/webp" };

// Mesma organização do PHP: {IMAGES_DIR}/{id}/{nome}. Público, como no site antigo.
export async function imageRoutes(app: FastifyInstance) {
  app.get("/images/:id", async (req, reply) => {
    const { id } = idParam.parse(req.params);
    if (!env.IMAGES_DIR) return reply.code(404).send({ error: "Imagem não encontrada." });

    const image = await db.image.findFirst({ where: { id, active: true }, select: { name: true } });
    const name = image?.name ? path.basename(image.name) : "";
    const type = TYPES[path.extname(name).toLowerCase()];
    if (!name || !type) return reply.code(404).send({ error: "Imagem não encontrada." });

    const root = path.resolve(env.IMAGES_DIR);
    const file = path.resolve(root, String(id), name);
    if (!file.startsWith(root + path.sep)) return reply.code(404).send({ error: "Imagem não encontrada." });

    try {
      const info = await stat(file);
      if (!info.isFile()) throw new Error("not a file");
    } catch {
      return reply.code(404).send({ error: "Imagem não encontrada." });
    }
    return reply.type(type).header("cache-control", "public, max-age=86400").send(createReadStream(file));
  });
}

const COVER_LEGEND = "Imagem do curso";

// Imagem do curso, pelo painel. Grava como as fotos: {IMAGES_DIR}/{id}/capa.ext.
export async function courseImageRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);
  app.addHook("preHandler", requireAdmin);
  app.addContentTypeParser(["image/jpeg", "image/png", "image/webp"], { parseAs: "buffer", bodyLimit: PHOTO_MAX_BYTES }, (_req, body, done) => done(null, body));

  // Só desativa imagens enviadas por aqui; as do sistema antigo podem estar em outro lugar.
  const retire = (imageId: number | null) => (imageId ? [db.image.updateMany({ where: { id: imageId, legend: COVER_LEGEND }, data: { active: false } })] : []);

  app.put("/admin/courses/:id/image", async (req, reply) => {
    const { id } = idParam.parse(req.params);
    if (!env.IMAGES_DIR) return reply.code(503).send({ error: "Envio de imagens indisponível no momento." });
    const data = Buffer.isBuffer(req.body) ? req.body : null;
    const ext = data && photoExtension(data);
    if (!data || !ext) return reply.code(422).send({ error: "Envie uma imagem JPG, PNG ou WebP de até 2 MB." });
    const course = await db.course.findUnique({ where: { id }, select: { imageId: true } });
    if (!course) return reply.code(404).send({ error: "Curso não encontrado." });

    const image = await db.image.create({ data: { name: `capa${ext}`, legend: COVER_LEGEND, accountId: Number(req.user.sub) }, select: { id: true } });
    const dir = path.join(path.resolve(env.IMAGES_DIR), String(image.id));
    try {
      await mkdir(dir, { recursive: true });
      await writeFile(path.join(dir, `capa${ext}`), data);
    } catch (error) {
      await db.image.delete({ where: { id: image.id } });
      await rm(dir, { recursive: true, force: true });
      throw error;
    }
    await db.$transaction([db.course.update({ where: { id }, data: { imageId: image.id } }), ...retire(course.imageId)]);
    return { imageId: image.id };
  });

  app.delete("/admin/courses/:id/image", async (req, reply) => {
    const { id } = idParam.parse(req.params);
    const course = await db.course.findUnique({ where: { id }, select: { imageId: true } });
    if (!course) return reply.code(404).send({ error: "Curso não encontrado." });
    await db.$transaction([db.course.update({ where: { id }, data: { imageId: null } }), ...retire(course.imageId)]);
    return { imageId: null };
  });
}
