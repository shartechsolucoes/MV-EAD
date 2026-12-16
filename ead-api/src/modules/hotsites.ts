import { createReadStream } from "node:fs";
import { mkdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Prisma } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { db } from "../db";
import { env } from "../env";
import { PHOTO_MAX_BYTES, photoExtension } from "./account";
import { requireAdmin } from "./admin";

const idParam = z.object({ id: z.coerce.number().int().positive() });
// image: imagem da hero; logo: logo do curso.
const fileParam = idParam.extend({ kind: z.enum(["image", "logo"]) });
const COLUMN = { image: "imageName", logo: "logoName" } as const;
const TYPES: Record<string, string> = { ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };
const emptyToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
const text = (max: number) => z.preprocess(emptyToNull, z.string().trim().max(max).nullable());

const hotsiteSchema = z
  .object({
    // Só o domínio: sem http, www, barra ou porta.
    domain: z.preprocess(
      (v) => (typeof v === "string" ? v.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "") || null : v),
      z.string().max(190).regex(/^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/, "Domínio inválido.").nullable(),
    ),
    summary: text(400),
    ctaLabel: text(40),
    art: z.enum(["planejados", "marceneiro", "gerente", "colchao", "esg"]).nullable(),
    // Espelha a imagem da hero na tela de cadastro.
    imageFlip: z.boolean().default(true),
    showPrice: z.boolean(),
    showCertificate: z.boolean(),
  })
  .strict();

// Fora da tabela images, que a importação esvazia: {IMAGES_DIR}/hotsites/{curso}/{arquivo}.
const folder = (courseId: number) => path.join(path.resolve(env.IMAGES_DIR ?? ""), "hotsites", String(courseId));

export async function hotsiteRoutes(app: FastifyInstance) {
  // Público: o site consulta para saber qual curso abre em cada domínio.
  app.get("/hotsites/domains", async () => ({
    domains: await db.hotsite.findMany({ where: { domain: { not: null }, course: { active: true } }, select: { domain: true, courseId: true } }),
  }));

  app.get("/hotsites/:id/:kind", async (req, reply) => {
    const missing = () => reply.code(404).send({ error: "Imagem não encontrada." });
    const params = fileParam.safeParse(req.params);
    if (!params.success || !env.IMAGES_DIR) return missing();
    const { id, kind } = params.data;
    const row = await db.hotsite.findUnique({ where: { courseId: id }, select: { imageName: true, logoName: true } });
    const name = row?.[COLUMN[kind]];
    if (!name) return missing();
    const file = path.join(folder(id), path.basename(name));
    try {
      if (!(await stat(file)).isFile()) return missing();
    } catch {
      return missing();
    }
    return reply.type(TYPES[path.extname(file)] ?? "application/octet-stream").header("cache-control", "public, max-age=86400").send(createReadStream(file));
  });

  app.register(async (admin) => {
    admin.addHook("preHandler", app.authenticate);
    admin.addHook("preHandler", requireAdmin);
    admin.addContentTypeParser(Object.values(TYPES), { parseAs: "buffer", bodyLimit: PHOTO_MAX_BYTES }, (_req, body, done) => done(null, body));

    admin.put("/admin/courses/:id/hotsite", async (req, reply) => {
      const { id } = idParam.parse(req.params);
      const data = hotsiteSchema.parse(req.body);
      try {
        return { hotsite: await db.hotsite.upsert({ where: { courseId: id }, create: { courseId: id, ...data }, update: data }) };
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
          if (error.code === "P2002") return reply.code(409).send({ error: "Este domínio já está em outro curso." });
          if (error.code === "P2003") return reply.code(404).send({ error: "Curso não encontrado." });
        }
        throw error;
      }
    });

    admin.put("/admin/courses/:id/hotsite/:kind", async (req, reply) => {
      const { id, kind } = fileParam.parse(req.params);
      if (!env.IMAGES_DIR) return reply.code(503).send({ error: "Envio de imagens indisponível no momento." });
      const data = Buffer.isBuffer(req.body) ? req.body : null;
      const ext = data && photoExtension(data);
      if (!data || !ext) return reply.code(422).send({ error: "Envie uma imagem JPG, PNG ou WebP de até 2 MB." });
      if (!(await db.course.count({ where: { id } }))) return reply.code(404).send({ error: "Curso não encontrado." });

      const column = COLUMN[kind];
      const previous = (await db.hotsite.findUnique({ where: { courseId: id }, select: { imageName: true, logoName: true } }))?.[column];
      const name = `${kind}-${Date.now()}${ext}`;
      await mkdir(folder(id), { recursive: true });
      await writeFile(path.join(folder(id), name), data);
      await db.hotsite.upsert({ where: { courseId: id }, create: { courseId: id, [column]: name }, update: { [column]: name } });
      if (previous) await rm(path.join(folder(id), path.basename(previous)), { force: true });
      return { name };
    });

    admin.delete("/admin/courses/:id/hotsite/:kind", async (req) => {
      const { id, kind } = fileParam.parse(req.params);
      const column = COLUMN[kind];
      const name = (await db.hotsite.findUnique({ where: { courseId: id }, select: { imageName: true, logoName: true } }))?.[column];
      if (name) {
        await db.hotsite.update({ where: { courseId: id }, data: { [column]: null } });
        if (env.IMAGES_DIR) await rm(path.join(folder(id), path.basename(name)), { force: true });
      }
      return { name: null };
    });
  });
}
