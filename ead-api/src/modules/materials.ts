import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import type { FastifyInstance, FastifyReply } from "fastify";
import { z } from "zod";
import { db } from "../db";
import { env } from "../env";
import { requireAdmin } from "./admin";
import { courseProgress } from "./progress";

const MAX_BYTES = 50 * 1024 * 1024;
const ALLOWED = [".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".odt", ".ods", ".odp", ".csv", ".txt", ".jpg", ".jpeg", ".png", ".webp", ".zip", ".mp3", ".mp4"];

const id = z.coerce.number().int().positive();
const idParam = z.object({ id });
const title = z.string().trim().min(1).max(150);
const uploadQuery = z.object({ name: z.string().trim().min(1).max(200), title, lessonId: id.optional() });
const patchSchema = z.object({ title, lessonId: z.number().int().positive().nullable(), active: z.boolean() }).partial().strict();
const select = { id: true, title: true, originalName: true, size: true, lessonId: true, active: true, createdAt: true } as const;

// O arquivo não é público: só sai por estas rotas, depois de conferir o acesso.
const folder = (courseId: number) => path.join(path.resolve(env.IMAGES_DIR ?? ""), "materials", String(courseId));
const filePath = (m: { courseId: number; fileName: string }) => path.join(folder(m.courseId), path.basename(m.fileName));

async function sendFile(reply: FastifyReply, m: { courseId: number; fileName: string; originalName: string }) {
  const missing = () => reply.code(404).send({ error: "Arquivo não encontrado." });
  if (!env.IMAGES_DIR) return missing();
  const file = filePath(m);
  const info = await stat(file).catch(() => null);
  if (!info?.isFile()) return missing();
  // Só o PDF abre no navegador; o resto é sempre baixado.
  const pdf = path.extname(file) === ".pdf";
  const name = encodeURIComponent(m.originalName).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return reply
    .type(pdf ? "application/pdf" : "application/octet-stream")
    .header("content-length", info.size)
    .header("content-disposition", `${pdf ? "inline" : "attachment"}; filename*=UTF-8''${name}`)
    .header("x-content-type-options", "nosniff")
    .header("cache-control", "private, no-store")
    .send(createReadStream(file));
}

/** Aulas do curso que o aluno pode abrir agora, ou null quando não tem acesso ao curso. */
async function openLessons(accountId: number, courseId: number) {
  const access = await db.enrollment.count({ where: { accountId, courseId, active: true, course: { active: true } } });
  if (!access) return null;
  const { modules } = await courseProgress(accountId, courseId);
  return new Set(modules.flatMap((m) => m.lessons).filter((l) => !l.locked).map((l) => l.id));
}

export async function materialRoutes(app: FastifyInstance) {
  app.get("/courses/:id/materials", { preHandler: app.authenticate }, async (req, reply) => {
    const { id: courseId } = idParam.parse(req.params);
    const open = await openLessons(Number(req.user.sub), courseId);
    if (!open) return reply.code(403).send({ error: "Sem acesso a este curso." });
    const materials = await db.material.findMany({
      where: { courseId, active: true },
      orderBy: { title: "asc" },
      select: { id: true, title: true, originalName: true, size: true, lessonId: true },
    });
    return { materials: materials.filter((m) => m.lessonId === null || open.has(m.lessonId)) };
  });

  app.get("/materials/:id/file", { preHandler: app.authenticate }, async (req, reply) => {
    const material = await db.material.findFirst({ where: { id: idParam.parse(req.params).id, active: true } });
    if (!material) return reply.code(404).send({ error: "Material não encontrado." });
    const open = await openLessons(Number(req.user.sub), material.courseId);
    if (!open || (material.lessonId !== null && !open.has(material.lessonId))) return reply.code(403).send({ error: "Sem acesso a este material." });
    return sendFile(reply, material);
  });

  app.register(async (admin) => {
    admin.addHook("preHandler", app.authenticate);
    admin.addHook("preHandler", requireAdmin);
    admin.addContentTypeParser("application/octet-stream", { parseAs: "buffer", bodyLimit: MAX_BYTES }, (_req, body, done) => done(null, body));

    const lessonInCourse = async (lessonId: number, courseId: number) => (await db.lesson.count({ where: { id: lessonId, module: { courseId } } })) > 0;

    admin.get("/admin/courses/:id/materials", async (req) => ({
      materials: await db.material.findMany({ where: { courseId: idParam.parse(req.params).id }, orderBy: { title: "asc" }, select }),
    }));

    admin.post("/admin/courses/:id/materials", async (req, reply) => {
      const { id: courseId } = idParam.parse(req.params);
      const query = uploadQuery.parse(req.query);
      if (!env.IMAGES_DIR) return reply.code(503).send({ error: "Envio de arquivos indisponível no momento." });
      const originalName = path.basename(query.name.replace(/\\/g, "/")).replace(/[\u0000-\u001f]/g, "");
      const ext = path.extname(originalName).toLowerCase();
      if (!ALLOWED.includes(ext)) return reply.code(422).send({ error: "Formato não aceito. Envie PDF, Office, imagem, texto, ZIP, MP3 ou MP4." });
      const data = Buffer.isBuffer(req.body) ? req.body : null;
      if (!data?.length) return reply.code(422).send({ error: "O arquivo está vazio." });
      if (!(await db.course.count({ where: { id: courseId } }))) return reply.code(404).send({ error: "Curso não encontrado." });
      if (query.lessonId && !(await lessonInCourse(query.lessonId, courseId))) return reply.code(422).send({ error: "A aula não é deste curso." });

      const fileName = `${randomUUID()}${ext}`;
      const file = filePath({ courseId, fileName });
      await mkdir(folder(courseId), { recursive: true });
      try {
        await writeFile(file, data);
        const material = await db.material.create({
          data: { courseId, lessonId: query.lessonId ?? null, title: query.title, fileName, originalName, size: data.length },
          select,
        });
        return reply.code(201).send({ material });
      } catch (error) {
        await rm(file, { force: true });
        throw error;
      }
    });

    admin.patch("/admin/materials/:id", async (req, reply) => {
      const { id: materialId } = idParam.parse(req.params);
      const data = patchSchema.parse(req.body);
      const material = await db.material.findUnique({ where: { id: materialId } });
      if (!material) return reply.code(404).send({ error: "Material não encontrado." });
      if (data.lessonId && !(await lessonInCourse(data.lessonId, material.courseId))) return reply.code(422).send({ error: "A aula não é deste curso." });
      return { material: await db.material.update({ where: { id: materialId }, data, select }) };
    });

    admin.delete("/admin/materials/:id", async (req, reply) => {
      const material = await db.material.findUnique({ where: { id: idParam.parse(req.params).id } });
      if (!material) return reply.code(404).send({ error: "Material não encontrado." });
      await db.material.delete({ where: { id: material.id } });
      if (env.IMAGES_DIR) await rm(filePath(material), { force: true });
      return { deleted: true };
    });

    admin.get("/admin/materials/:id/file", async (req, reply) => {
      const material = await db.material.findUnique({ where: { id: idParam.parse(req.params).id } });
      if (!material) return reply.code(404).send({ error: "Material não encontrado." });
      return sendFile(reply, material);
    });
  });
}
