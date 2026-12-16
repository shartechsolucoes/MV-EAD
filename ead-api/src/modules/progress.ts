import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { certificateCode } from "../certificate-code";
import { db } from "../db";

const idParam = z.object({ id: z.coerce.number().int().positive() });

/** Progresso e bloqueios do aluno no curso. Também decide se uma aula pode ser aberta. */
export async function courseProgress(accountId: number, id: number) {
    // Uma consulta para a estrutura e uma para as notas, sem consulta por aula como no PHP.
    const [modules, attempts, last] = await Promise.all([
      db.module.findMany({
        where: { courseId: id, active: true },
        orderBy: { title: "asc" },
        select: {
          id: true,
          title: true,
          average: true,
          availableFrom: true,
          lessons: {
            where: { active: true },
            orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
            select: { id: true, title: true, average: true, _count: { select: { questions: { where: { active: true } } } } },
          },
        },
      }),
      db.attempt.findMany({
        where: { accountId, status: "COMPLETED", lesson: { module: { courseId: id } } },
        select: { lessonId: true, grade: true },
      }),
      db.lastLesson.findUnique({ where: { accountId_courseId: { accountId, courseId: id } }, select: { lessonId: true } }),
    ]);

    const best = new Map<number, number>();
    const finished = new Set<number>();
    for (const a of attempts) {
      finished.add(a.lessonId);
      if (a.grade !== null) best.set(a.lessonId, Math.max(best.get(a.lessonId) ?? 0, Number(a.grade)));
    }

    const now = new Date();
    let totalLessons = 0;
    let completedLessons = 0;
    let blockedBy: { title: string; average: number; requiredAverage: number } | null = null;

    const result = modules.map((module) => {
      const graded = module.lessons.filter((l) => Number(l.average) !== 0);
      const sum = graded.reduce((acc, l) => acc + (best.get(l.id) ?? 0), 0);
      const average = graded.length ? Math.round((sum / graded.length) * 100) / 100 : null;
      const required = Number(module.average);
      const lock =
        module.availableFrom && module.availableFrom > now
          ? { type: "date" as const, availableFrom: module.availableFrom }
          : blockedBy && { type: "grade" as const, ...blockedBy };
      const locked = Boolean(lock);

      const lessons = module.lessons.map((l) => {
        const hasAssessment = l._count.questions > 0;
        // Fez a avaliação, a aula conta como feita, qualquer que seja a nota. Sem média, conta sozinha.
      const completed = Number(l.average) === 0 || finished.has(l.id);
        totalLessons++;
        if (completed) completedLessons++;
        // Módulo bloqueado bloqueia todas as aulas dele, mesmo as já feitas.
        return { id: l.id, title: l.title, hasAssessment, bestGrade: best.get(l.id) ?? null, passingGrade: Number(l.average), completed, locked };
      });

      // Atingir a média exigida libera o módulo seguinte; no PHP, o empate bloqueava.
      if (!blockedBy && required !== 0 && (average ?? 0) < required) {
        blockedBy = { title: module.title, average: average ?? 0, requiredAverage: required };
      }
      return { id: module.id, title: module.title, requiredAverage: required, average, locked, lock, lessons };
    });

    // Continuar: a última aula aberta, se ainda estiver liberada; senão a primeira pendente; senão a primeira.
    const open = result.flatMap((m) => m.lessons).filter((l) => !l.locked);
    const resume = open.find((l) => l.id === last?.lessonId) ?? open.find((l) => !l.completed) ?? open[0] ?? null;

    return {
      resumeLessonId: resume?.id ?? null,
      // Já começou: abriu alguma aula ou fez alguma avaliação.
      started: Boolean(last) || attempts.length > 0,
      progress: totalLessons ? Math.round((completedLessons / totalLessons) * 100) : 0,
      completedLessons,
      totalLessons,
      // Avaliação feita, mas com nota abaixo da média da aula.
      belowAverage: result.flatMap((m) => m.lessons).filter((l) => l.bestGrade !== null && l.bestGrade < l.passingGrade).length,
      modules: result,
    };
}

/** true quando a aula existe no curso e não está bloqueada para o aluno. */
export async function canOpenLesson(accountId: number, courseId: number, lessonId: number) {
  const { modules } = await courseProgress(accountId, courseId);
  const lesson = modules.flatMap((m) => m.lessons).find((l) => l.id === lessonId);
  return Boolean(lesson && !lesson.locked);
}

export async function progressRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);

  app.get("/courses/:id/progress", async (req, reply) => {
    const { id } = idParam.parse(req.params);
    const accountId = Number(req.user.sub);

    const enrolled = await db.enrollment.count({ where: { accountId, courseId: id, active: true } });
    if (!enrolled) return reply.code(403).send({ error: "Sem acesso a este curso." });
    return courseProgress(accountId, id);
  });

  app.get("/me/certificates", async (req) => {
    const rows = await db.certificate.findMany({
      where: { accountId: Number(req.user.sub), issued: true },
      select: { issuedAt: true, course: { select: { id: true, title: true, workload: true, certificateTemplate: { select: { enabled: true } } } } },
      orderBy: [{ issuedAt: "desc" }, { createdAt: "desc" }],
    });
    // available: o painel já liberou o PDF deste curso. code: link público de verificação.
    const accountId = Number(req.user.sub);
    return {
      certificates: rows.map(({ issuedAt, course: { certificateTemplate, ...course } }) => {
        const available = certificateTemplate?.enabled ?? false;
        return { issuedAt, course, available, code: available ? certificateCode(accountId, course.id) : null };
      }),
    };
  });
}
