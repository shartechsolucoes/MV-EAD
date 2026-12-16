import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { db } from "../db";
import { canOpenLesson } from "./progress";

const idParam = z.object({ id: z.coerce.number().int().positive() });

const hasAccess = async (accountId: number, courseId: number) =>
  (await db.enrollment.count({ where: { accountId, courseId, active: true } })) > 0;

export async function courseRoutes(app: FastifyInstance) {
  // Público: usado no formulário de cadastro.
  app.get("/courses", async () => ({
    courses: await db.course.findMany({
      where: { active: true },
      select: { id: true, title: true, workload: true, imageId: true },
      orderBy: { title: "asc" },
    }),
  }));

  // Público: hotsite do curso. Só títulos das aulas; sem conteúdo, material nem aviso dos alunos.
  app.get("/courses/:id/public", async (req, reply) => {
    const { id } = idParam.parse(req.params);
    const course = await db.course.findFirst({
      where: { id, active: true },
      select: {
        id: true,
        title: true,
        description: true,
        workload: true,
        imageId: true,
        color: true,
        price: true,
        hotsite: { select: { summary: true, ctaLabel: true, art: true, imageName: true, imageFlip: true, logoName: true, showPrice: true, showCertificate: true } },
        modules: {
          where: { active: true },
          orderBy: { title: "asc" },
          select: {
            id: true,
            title: true,
            lessons: { where: { active: true }, orderBy: [{ sortOrder: "asc" }, { title: "asc" }], select: { id: true, title: true } },
          },
        },
      },
    });
    if (!course) return reply.code(404).send({ error: "Curso não encontrado." });
    // O preço só sai quando o painel manda mostrar.
    const { price, ...data } = course;
    return { course: { ...data, price: course.hotsite?.showPrice ? Number(price) : null } };
  });

  // Público: termo de uso e textos informativos.
  app.get("/pages/:id", async (req, reply) => {
    const { id } = idParam.parse(req.params);
    const page = await db.page.findFirst({ where: { id, active: true }, select: { id: true, title: true, content: true } });
    if (!page) return reply.code(404).send({ error: "Página não encontrada." });
    return { page };
  });

  app.get("/me/courses", { preHandler: app.authenticate }, async (req) => {
    const enrollments = await db.enrollment.findMany({
      where: { accountId: Number(req.user.sub), active: true, course: { active: true } },
      select: { course: { select: { id: true, title: true, workload: true, imageId: true } } },
      orderBy: { course: { title: "asc" } },
    });
    return { courses: enrollments.map((e) => e.course) };
  });

  app.get("/courses/:id", { preHandler: app.authenticate }, async (req, reply) => {
    const { id } = idParam.parse(req.params);
    const accountId = Number(req.user.sub);

    const course = await db.course.findFirst({
      where: { id, active: true },
      select: {
        id: true,
        title: true,
        description: true,
        workload: true,
        imageId: true,
        message: true,
        modules: {
          where: { active: true },
          orderBy: { title: "asc" },
          select: {
            id: true,
            title: true,
            average: true,
            lessons: {
              where: { active: true },
              orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
              select: { id: true, title: true, average: true },
            },
          },
        },
      },
    });
    if (!course) return reply.code(404).send({ error: "Curso não encontrado." });

    const access = await hasAccess(accountId, id);
    const request = await db.enrollmentRequest.findUnique({
      where: { accountId_courseId: { accountId, courseId: id } },
      select: { status: true },
    });
    // O aviso é para quem está no curso.
    return { course: { ...course, message: access ? course.message : null }, access, requestStatus: request?.status ?? null };
  });

  // Antes o aluno vinha do request; agora vem sempre do token.
  app.post("/courses/:id/enrollment-request", { preHandler: app.authenticate }, async (req, reply) => {
    const { id } = idParam.parse(req.params);
    const accountId = Number(req.user.sub);

    const course = await db.course.findFirst({ where: { id, active: true }, select: { id: true } });
    if (!course) return reply.code(404).send({ error: "Curso não encontrado." });

    const request = await db.enrollmentRequest.upsert({
      where: { accountId_courseId: { accountId, courseId: id } },
      create: { accountId, courseId: id },
      update: {},
      select: { status: true },
    });
    return reply.code(201).send({ status: request.status });
  });

  app.get("/lessons/:id", { preHandler: app.authenticate }, async (req, reply) => {
    const { id } = idParam.parse(req.params);

    const lesson = await db.lesson.findFirst({
      where: {
        id,
        active: true,
        module: { active: true },
      },
      select: {
        id: true,
        title: true,
        description: true,
        materialUrl: true,
        module: { select: { id: true, courseId: true, title: true, course: { select: { title: true, message: true } } } },
      },
    });
    if (!lesson) return reply.code(404).send({ error: "Aula não encontrada." });

    if (!(await hasAccess(Number(req.user.sub), lesson.module.courseId))) {
      return reply.code(403).send({ error: "Sem acesso a este curso." });
    }
    // Bloqueio por data ou por média vale também para quem abre a aula pelo link.
    if (!(await canOpenLesson(Number(req.user.sub), lesson.module.courseId, lesson.id))) {
      return reply.code(403).send({ error: "Esta aula está bloqueada." });
    }
    // Guarda a última aula aberta para o "Continuar". O admin que entrou como o aluno não mexe nisso.
    if (!req.user.imp) {
      const key = { accountId: Number(req.user.sub), courseId: lesson.module.courseId };
      await db.lastLesson.upsert({
        where: { accountId_courseId: key },
        create: { ...key, lessonId: lesson.id },
        update: { lessonId: lesson.id },
      });
      // Histórico de acesso à aula. O ID alto não colide com o log do sistema antigo numa nova importação.
      await db.accessLog.create({
        data: { id: BigInt(Date.now()) * 1000n + BigInt(Math.floor(Math.random() * 1000)), accountId: key.accountId, page: "Aula", courseId: key.courseId, lessonId: lesson.id },
      });
    }
    return { lesson };
  });
}
