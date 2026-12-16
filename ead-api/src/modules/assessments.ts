import { Prisma } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { db } from "../db";
import { canOpenLesson } from "./progress";

const MAX_ATTEMPTS = 3;

const idParam = z.object({ id: z.coerce.number().int().positive() });
const answerSchema = z.object({ questionId: z.number().int().positive(), answerId: z.number().int().positive() });

const submitSchema = z.object({ answers: z.array(answerSchema).min(1).max(500) });

async function maxAttempts(tx: Prisma.TransactionClient, accountId: number, lessonId: number) {
  const row = await tx.attemptExtra.findUnique({ where: { accountId_lessonId: { accountId, lessonId } }, select: { extra: true } });
  return MAX_ATTEMPTS + (row?.extra ?? 0);
}

// De qual aula é a avaliação, para o cabeçalho e o "voltar" da tela.
const lessonInfo = { select: { id: true, title: true, module: { select: { title: true, course: { select: { id: true, title: true } } } } } } as const;

const round = (value: number) => Math.round(value * 100) / 100;

async function lessonForStudent(lessonId: number, accountId: number) {
  const lesson = await db.lesson.findFirst({
    where: {
      id: lessonId,
      active: true,
      module: { active: true, course: { enrollments: { some: { accountId, active: true } } } },
    },
    select: { id: true, module: { select: { courseId: true } } },
  });
  // Mesma regra da aula: módulo bloqueado por data ou média não abre a avaliação.
  if (!lesson || !(await canOpenLesson(accountId, lesson.module.courseId, lesson.id))) return null;
  return lesson;
}

export async function assessmentRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);

  app.get("/lessons/:id/assessment", async (req, reply) => {
    const { id } = idParam.parse(req.params);
    const accountId = Number(req.user.sub);
    if (!(await lessonForStudent(id, accountId))) return reply.code(403).send({ error: "Sem acesso a esta aula." });

    const [questions, attempts, max, lesson] = await Promise.all([
      db.question.count({ where: { lessonId: id, active: true } }),
      db.attempt.findMany({ where: { lessonId: id, accountId }, select: { id: true, status: true, grade: true } }),
      maxAttempts(db, accountId, id),
      db.lesson.findUniqueOrThrow({ where: { id }, select: { average: true } }),
    ]);
    const completed = attempts.filter((a) => a.status === "COMPLETED");
    const open = attempts.find((a) => a.status === "OPEN");
    const grades = completed.flatMap((a) => (a.grade === null ? [] : [Number(a.grade)]));

    return {
      questions,
      attemptsUsed: completed.length,
      maxAttempts: max,
      bestGrade: grades.length ? Math.max(...grades) : null,
      // Nota mínima da aula (0 = aula sem nota exigida).
      passingGrade: Number(lesson.average),
      openAttemptId: open?.id ?? null,
      canAttempt: questions > 0 && (Boolean(open) || completed.length < max),
    };
  });

  // Abre uma tentativa ou devolve a que está em aberto.
  app.post("/lessons/:id/attempts", async (req, reply) => {
    const { id } = idParam.parse(req.params);
    const accountId = Number(req.user.sub);
    if (!(await lessonForStudent(id, accountId))) return reply.code(403).send({ error: "Sem acesso a esta aula." });
    if (!(await db.question.count({ where: { lessonId: id, active: true } }))) {
      return reply.code(422).send({ error: "Esta aula não tem avaliação." });
    }

    const attempt = await db.$transaction(async (tx) => {
      // Trava a conta para duas requisições simultâneas não passarem do limite.
      await tx.$queryRaw`SELECT id FROM accounts WHERE id = ${accountId} FOR UPDATE`;

      const open = await tx.attempt.findFirst({ where: { lessonId: id, accountId, status: "OPEN" }, select: { id: true } });
      if (open) return open;

      const used = await tx.attempt.count({ where: { lessonId: id, accountId, status: "COMPLETED" } });
      if (used >= (await maxAttempts(tx, accountId, id))) return null;

      return tx.attempt.create({ data: { lessonId: id, accountId }, select: { id: true } });
    });

    if (!attempt) return reply.code(403).send({ error: "Você já usou todas as tentativas." });
    return reply.code(201).send({ attemptId: attempt.id });
  });

  app.get("/attempts/:id/next-question", async (req, reply) => {
    const { id } = idParam.parse(req.params);
    const attempt = await db.attempt.findFirst({
      where: { id, accountId: Number(req.user.sub) },
      select: { lessonId: true, status: true },
    });
    if (!attempt) return reply.code(404).send({ error: "Tentativa não encontrada." });
    if (attempt.status === "COMPLETED") return { completed: true, question: null };

    const question = await db.question.findFirst({
      where: { lessonId: attempt.lessonId, active: true, given: { none: { attemptId: id } } },
      orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
      select: {
        id: true,
        title: true,
        type: true,
        answers: { where: { active: true }, orderBy: { title: "asc" }, select: { id: true, title: true } },
      },
    });
    return { completed: false, question };
  });

  app.post("/attempts/:id/answers", async (req, reply) => {
    const { id } = idParam.parse(req.params);
    const { questionId, answerId } = answerSchema.parse(req.body);
    const accountId = Number(req.user.sub);

    try {
      const result = await db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM attempts WHERE id = ${id} FOR UPDATE`;

        const attempt = await tx.attempt.findFirst({ where: { id, accountId }, select: { lessonId: true, status: true } });
        if (!attempt) return { code: 404, error: "Tentativa não encontrada." };
        if (attempt.status === "COMPLETED") return { code: 409, error: "Tentativa já concluída." };

        const answer = await tx.answer.findFirst({
          where: { id: answerId, active: true, question: { id: questionId, lessonId: attempt.lessonId, active: true } },
          select: { id: true },
        });
        if (!answer) return { code: 422, error: "Resposta inválida." };

        await tx.attemptAnswer.create({ data: { attemptId: id, questionId, answerId } });

        const total = await tx.question.count({ where: { lessonId: attempt.lessonId, active: true } });
        const given = await tx.attemptAnswer.findMany({
          where: { attemptId: id, question: { active: true } },
          select: { answer: { select: { score: true } } },
        });
        if (given.length < total) return { completed: false };

        const grade = round((10 / total) * given.filter((g) => g.answer.score !== 0).length);
        await tx.attempt.update({ where: { id }, data: { status: "COMPLETED", grade } });
        return { completed: true, grade };
      });

      if ("error" in result) return reply.code(result.code!).send({ error: result.error });
      return result;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        return reply.code(409).send({ error: "Pergunta já respondida." });
      }
      throw error;
    }
  });

  // Todas as perguntas ainda sem resposta, para responder de uma vez.
  app.get("/attempts/:id/questions", async (req, reply) => {
    const { id } = idParam.parse(req.params);
    const attempt = await db.attempt.findFirst({
      where: { id, accountId: Number(req.user.sub) },
      select: { lessonId: true, status: true, lesson: lessonInfo },
    });
    if (!attempt) return reply.code(404).send({ error: "Tentativa não encontrada." });
    if (attempt.status === "COMPLETED") return { completed: true, lesson: attempt.lesson, questions: [] };

    const questions = await db.question.findMany({
      where: { lessonId: attempt.lessonId, active: true, given: { none: { attemptId: id } } },
      orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
      select: {
        id: true,
        title: true,
        type: true,
        answers: { where: { active: true }, orderBy: { title: "asc" }, select: { id: true, title: true } },
      },
    });
    return { completed: false, lesson: attempt.lesson, questions };
  });

  // Grava as respostas e conclui a tentativa na mesma transação: ou entra tudo, ou nada.
  app.post("/attempts/:id/submit", async (req, reply) => {
    const { id } = idParam.parse(req.params);
    const { answers } = submitSchema.parse(req.body);
    const accountId = Number(req.user.sub);

    const result = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM attempts WHERE id = ${id} FOR UPDATE`;

      const attempt = await tx.attempt.findFirst({ where: { id, accountId }, select: { lessonId: true, status: true } });
      if (!attempt) return { code: 404, error: "Tentativa não encontrada." };
      if (attempt.status === "COMPLETED") return { code: 409, error: "Tentativa já concluída." };

      const pending = await tx.question.findMany({
        where: { lessonId: attempt.lessonId, active: true, given: { none: { attemptId: id } } },
        select: { id: true },
      });
      const sent = new Set(answers.map((a) => a.questionId));
      if (sent.size !== answers.length || pending.length !== sent.size || pending.some((q) => !sent.has(q.id))) {
        return { code: 422, error: "Responda todas as perguntas." };
      }

      const valid = await tx.answer.count({
        where: { active: true, OR: answers.map((a) => ({ id: a.answerId, questionId: a.questionId })) },
      });
      if (valid !== answers.length) return { code: 422, error: "Resposta inválida." };

      await tx.attemptAnswer.createMany({ data: answers.map((a) => ({ attemptId: id, ...a })) });

      const given = await tx.attemptAnswer.findMany({
        where: { attemptId: id, question: { active: true } },
        select: { answer: { select: { score: true } } },
      });
      const grade = round((10 / given.length) * given.filter((g) => g.answer.score !== 0).length);
      await tx.attempt.update({ where: { id }, data: { status: "COMPLETED", grade } });
      return { completed: true, grade };
    });

    if ("error" in result) return reply.code(result.code!).send({ error: result.error });
    return result;
  });

  app.get("/attempts/:id/result", async (req, reply) => {
    const { id } = idParam.parse(req.params);
    const attempt = await db.attempt.findFirst({
      where: { id, accountId: Number(req.user.sub), status: "COMPLETED" },
      select: {
        id: true,
        lessonId: true,
        grade: true,
        lesson: lessonInfo,
        answers: {
          orderBy: { question: { title: "asc" } },
          select: {
            question: { select: { title: true } },
            answer: { select: { title: true, score: true } },
          },
        },
      },
    });
    if (!attempt) return reply.code(404).send({ error: "Resultado não encontrado." });

    return {
      attemptId: attempt.id,
      lessonId: attempt.lessonId,
      lesson: attempt.lesson,
      grade: attempt.grade,
      answers: attempt.answers.map((a) => ({ question: a.question.title, answer: a.answer.title, correct: a.answer.score !== 0 })),
    };
  });
}
