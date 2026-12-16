import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { inflateSync } from "node:zlib";
import type { FastifyInstance, FastifyReply } from "fastify";
import { z } from "zod";
import { parseCertificateCode } from "../certificate-code";
import { certificatePdf } from "../certificate-pdf";
import { db } from "../db";
import { env } from "../env";
import { photoExtension } from "./account";
import { requireAdmin } from "./admin";

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_PIXELS = 25_000_000;
const idParam = z.object({ id: z.coerce.number().int().positive() });
const COLUMN = { background: "backgroundFile", logo: "logoFile", sign1: "sign1File", sign2: "sign2File" } as const;
type Kind = keyof typeof COLUMN;
const fileParam = idParam.extend({ kind: z.enum(["background", "logo", "sign1", "sign2"]) });

const optional = z.string().trim().max(80).nullable().transform((v) => v || null);
const templateSchema = z
  .object({
    enabled: z.boolean(),
    title: z.string().trim().min(1).max(80),
    intro: z.string().trim().max(160),
    body: z.string().trim().min(1).max(500),
    color: z.string().regex(/^#[0-9a-f]{6}$/i, "Use uma cor no formato #rrggbb."),
    sign1Name: optional,
    sign1Role: optional,
    sign2Name: optional,
    sign2Role: optional,
  })
  .strict();
type Fields = z.infer<typeof templateSchema>;

const DEFAULTS: Fields = {
  enabled: false,
  title: "Certificado de Conclusão",
  intro: "Certificamos que",
  body: "concluiu com aproveitamento o curso {curso}, oferecido pela Móveis de Valor.",
  color: "#4152d9",
  sign1Name: null,
  sign1Role: null,
  sign2Name: null,
  sign2Role: null,
};

const folder = (courseId: number) => path.join(path.resolve(env.IMAGES_DIR ?? ""), "certificates", String(courseId));
const read = async (dir: string, name: string | null | undefined) =>
  name && env.IMAGES_DIR ? readFile(path.join(dir, path.basename(name))).catch(() => null) : null;

/** O gerador de PDF só lê JPG e PNG, e um PNG corrompido derrubaria a API: confere antes de guardar. */
function usableImage(data: Buffer) {
  const ext = photoExtension(data);
  if (ext === ".jpg") return ext;
  if (ext !== ".png" || data.length < 33 || data.readUInt32BE(16) * data.readUInt32BE(20) > MAX_PIXELS) return null;
  try {
    const idat: Buffer[] = [];
    for (let at = 8; at + 12 <= data.length; ) {
      const size = data.readUInt32BE(at);
      if (data.toString("latin1", at + 4, at + 8) === "IDAT") idat.push(data.subarray(at + 8, at + 8 + size));
      at += size + 12;
    }
    inflateSync(Buffer.concat(idat), { maxOutputLength: MAX_PIXELS * 8 + 1_000_000 });
    return ext;
  } catch {
    return null;
  }
}

async function render(courseId: number, fields: Fields, student: string, issuedAt: Date | null) {
  const course = await db.course.findUniqueOrThrow({
    where: { id: courseId },
    select: { title: true, workload: true, certificateTemplate: true, hotsite: { select: { logoName: true } } },
  });
  const t = course.certificateTemplate;
  const dir = folder(courseId);
  const [background, ownLogo, sign1, sign2] = await Promise.all([read(dir, t?.backgroundFile), read(dir, t?.logoFile), read(dir, t?.sign1File), read(dir, t?.sign2File)]);
  // Sem logo própria, usa a do hotsite (se for um formato que o PDF aceita).
  const hotsiteLogo = ownLogo ? null : await read(path.join(path.resolve(env.IMAGES_DIR ?? ""), "hotsites", String(courseId)), course.hotsite?.logoName);
  return certificatePdf({
    ...fields,
    student,
    course: course.title,
    workload: course.workload,
    issuedAt,
    background,
    logo: ownLogo ?? (hotsiteLogo && usableImage(hotsiteLogo) ? hotsiteLogo : null),
    signatures: [
      { name: fields.sign1Name, role: fields.sign1Role, image: sign1 },
      { name: fields.sign2Name, role: fields.sign2Role, image: sign2 },
    ],
  });
}

const sendPdf = (reply: FastifyReply, pdf: Buffer, name: string) =>
  reply
    .type("application/pdf")
    .header("content-disposition", `attachment; filename*=UTF-8''${encodeURIComponent(name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`)
    .header("cache-control", "private, no-store")
    .send(pdf);

export async function certificateRoutes(app: FastifyInstance) {
  // Verificação pública: quem recebe o link confere que o certificado foi emitido.
  app.get("/certificates/:code", { config: { rateLimit: { max: 30, timeWindow: "1 minute" } } }, async (req, reply) => {
    const { code } = z.object({ code: z.string().max(40) }).parse(req.params);
    const ids = parseCertificateCode(code);
    const certificate = ids
      ? await db.certificate.findFirst({
          where: { ...ids, issued: true, course: { certificateTemplate: { enabled: true } } },
          select: { issuedAt: true, account: { select: { name: true } }, course: { select: { title: true, workload: true } } },
        })
      : null;
    if (!certificate) return reply.code(404).send({ error: "Certificado não encontrado." });
    return { student: certificate.account.name, course: certificate.course.title, workload: certificate.course.workload, issuedAt: certificate.issuedAt };
  });

  // O aluno baixa o próprio certificado, mesmo que o acesso ao curso já tenha terminado.
  app.get("/me/certificates/:id/pdf", { preHandler: app.authenticate }, async (req, reply) => {
    const { id: courseId } = idParam.parse(req.params);
    const certificate = await db.certificate.findFirst({
      where: { accountId: Number(req.user.sub), courseId, issued: true },
      select: { issuedAt: true, account: { select: { name: true } }, course: { select: { title: true, certificateTemplate: true } } },
    });
    const template = certificate?.course.certificateTemplate;
    if (!certificate || !template?.enabled) return reply.code(404).send({ error: "Certificado não disponível." });
    const pdf = await render(courseId, template, certificate.account.name, certificate.issuedAt);
    return sendPdf(reply, pdf, `Certificado - ${certificate.course.title}.pdf`);
  });

  app.register(async (admin) => {
    admin.addHook("preHandler", app.authenticate);
    admin.addHook("preHandler", requireAdmin);
    admin.addContentTypeParser(["image/jpeg", "image/png", "image/webp"], { parseAs: "buffer", bodyLimit: MAX_BYTES }, (_req, body, done) => done(null, body));

    const exists = async (id: number) => (await db.course.count({ where: { id } })) > 0;
    const notFound = (reply: FastifyReply) => reply.code(404).send({ error: "Curso não encontrado." });

    admin.get("/admin/courses/:id/certificate", async (req, reply) => {
      const { id } = idParam.parse(req.params);
      const course = await db.course.findUnique({ where: { id }, select: { color: true, workload: true, certificateTemplate: true } });
      if (!course) return notFound(reply);
      const t = course.certificateTemplate;
      const fields = t ? (Object.fromEntries(Object.keys(DEFAULTS).map((k) => [k, t[k as keyof Fields]])) as Fields) : { ...DEFAULTS, color: course.color ?? DEFAULTS.color };
      return {
        template: fields,
        files: { background: Boolean(t?.backgroundFile), logo: Boolean(t?.logoFile), sign1: Boolean(t?.sign1File), sign2: Boolean(t?.sign2File) },
        workload: course.workload,
        issued: await db.certificate.count({ where: { courseId: id, issued: true } }),
      };
    });

    admin.put("/admin/courses/:id/certificate", async (req, reply) => {
      const { id } = idParam.parse(req.params);
      const data = templateSchema.parse(req.body);
      if (!(await exists(id))) return notFound(reply);
      await db.certificateTemplate.upsert({ where: { courseId: id }, create: { courseId: id, ...data }, update: data });
      return { template: data };
    });

    // Prévia com o que está na tela, ainda sem salvar.
    admin.post("/admin/courses/:id/certificate/preview", async (req, reply) => {
      const { id } = idParam.parse(req.params);
      const data = templateSchema.parse(req.body);
      if (!(await exists(id))) return notFound(reply);
      return sendPdf(reply, await render(id, data, "Nome do Aluno", new Date()), "previa.pdf");
    });

    admin.put("/admin/courses/:id/certificate/:kind", async (req, reply) => {
      const { id, kind } = fileParam.parse(req.params);
      if (!env.IMAGES_DIR) return reply.code(503).send({ error: "Envio de imagens indisponível no momento." });
      const data = Buffer.isBuffer(req.body) ? req.body : null;
      const ext = data && usableImage(data);
      if (!data || !ext) return reply.code(422).send({ error: "Envie uma imagem JPG ou PNG válida de até 5 MB." });
      const course = await db.course.findUnique({ where: { id }, select: { color: true, certificateTemplate: true } });
      if (!course) return notFound(reply);

      const column = COLUMN[kind as Kind];
      const name = `${randomUUID()}${ext}`;
      await mkdir(folder(id), { recursive: true });
      await writeFile(path.join(folder(id), name), data);
      await db.certificateTemplate.upsert({
        where: { courseId: id },
        create: { courseId: id, ...DEFAULTS, color: course.color ?? DEFAULTS.color, [column]: name },
        update: { [column]: name },
      });
      const previous = course.certificateTemplate?.[column];
      if (previous) await rm(path.join(folder(id), path.basename(previous)), { force: true });
      return { saved: true };
    });

    admin.delete("/admin/courses/:id/certificate/:kind", async (req) => {
      const { id, kind } = fileParam.parse(req.params);
      const column = COLUMN[kind as Kind];
      const name = (await db.certificateTemplate.findUnique({ where: { courseId: id } }))?.[column];
      if (name) {
        await db.certificateTemplate.update({ where: { courseId: id }, data: { [column]: null } });
        if (env.IMAGES_DIR) await rm(path.join(folder(id), path.basename(name)), { force: true });
      }
      return { saved: true };
    });
  });
}
