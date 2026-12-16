import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { db } from "../db";
import { env } from "../env";
import { hashPassword } from "../password";
import { formatPhone } from "../phone";

const ADMIN_TYPE = 1;

const idParam = z.object({ id: z.coerce.number().int().positive() });
const id = z.number().int().positive();
const listQuery = z.object({
  search: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(30),
  typeId: z.coerce.number().int().positive().optional(),
  store: z.string().trim().max(200).optional(),
  companyId: z.coerce.number().int().positive().optional(),
  // 1: só contas cujo usuário se repete em outra conta.
  dup: z.literal("1").optional(),
  sort: z.enum(["name", "email", "username", "cell", "store", "type", "createdAt", "lastLoginAt", "active"]).default("name"),
  dir: z.enum(["asc", "desc"]).default("asc"),
});
const enrollmentSchema = z.object({ accountId: id, courseId: id });
const certificateSchema = enrollmentSchema.extend({ issued: z.boolean() });
const attemptExtraSchema = z.object({ accountId: id, lessonId: id, extra: z.number().int().min(0).max(20) });
const requestQuery = z.object({ status: z.enum(["PENDING", "APPROVED"]).default("PENDING") });
const reportQuery = z.object({ courseId: z.coerce.number().int().positive() });

const average = z.number().min(0).max(100);
const courseSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().default(""),
  type: z.number().int().default(0),
  average: average.default(0),
  active: z.boolean().default(true),
  price: z.number().min(0).default(0),
  imageId: id.nullable().optional(),
  workload: z.string().trim().max(300).default(""),
  // Cor do hotsite; null volta para a cor padrão.
  color: z.string().regex(/^#[0-9a-f]{6}$/i, "Use uma cor no formato #rrggbb.").nullable().optional(),
  // Vazio vira null: o aviso some para os alunos.
  message: z.string().nullable().transform((v) => (v && v.replace(/<[^>]*>|&nbsp;/g, "").trim() ? v : null)).default(null),
});
const moduleSchema = z.object({
  courseId: id,
  title: z.string().trim().min(1).max(200),
  description: z.string().default(""),
  active: z.boolean().default(true),
  average: average.default(0),
  availableFrom: z.coerce.date().nullable().optional(),
});
const lessonSchema = z.object({
  moduleId: id,
  title: z.string().trim().min(1).max(200),
  description: z.string().default(""),
  active: z.boolean().default(true),
  average: average.default(0),
  sortOrder: z.number().int().default(0),
  materialUrl: z.string().trim().url().max(600).nullable().optional(),
  imageId: id.nullable().optional(),
});
const questionSchema = z.object({
  lessonId: id,
  title: z.string().trim().min(1).max(600),
  type: z.string().trim().max(2).default("O"),
  active: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
});
const answerSchema = z.object({
  questionId: id,
  title: z.string().trim().min(1).max(600),
  score: z.number().int().default(0),
  active: z.boolean().default(true),
});

const text = (max: number) => z.string().trim().max(max).nullable();
const profileFields = {
  sex: z.number().int().min(1).max(2).nullable(),
  birthday: z.coerce.date().nullable(),
  cpf: text(16),
  phone: text(19).transform(formatPhone),
  cell: text(16).transform(formatPhone),
  address: text(200),
  addressNumber: text(10),
  district: text(200),
  cep: text(12),
  complement: text(200),
  city: text(50),
  stateId: z.string().length(2).nullable(),
  store: text(200),
  referralSource: text(200),
};
const username = z.string().trim().toLowerCase().regex(/^[a-z0-9 ]+$/, "Contém caracteres inválidos.").max(60);

// Tipo de conta e senha ficam nas rotas de /admin/accounts.
const studentSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    email: z.string().trim().toLowerCase().email().max(160),
    username,
    ...profileFields,
    active: z.boolean(),
    companyId: id.nullable(),
    coordinator: z.boolean(),
  })
  .partial()
  .strict();

const password = z.string().min(6).max(72);
const accountCreateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().toLowerCase().email().max(160),
  username: username.optional(),
  ...z.object(profileFields).partial().shape,
  accountTypeId: id,
  password,
});
const accessSchema = z.object({ accountTypeId: id, password }).partial().strict();

const studentSelect = {
  id: true,
  imageId: true,
  username: true,
  name: true,
  email: true,
  phone: true,
  cell: true,
  cpf: true,
  city: true,
  sex: true,
  birthday: true,
  address: true,
  addressNumber: true,
  district: true,
  cep: true,
  complement: true,
  stateId: true,
  store: true,
  referralSource: true,
  active: true,
  accountTypeId: true,
  companyId: true,
  coordinator: true,
  company: { select: { id: true, name: true } },
  lastLoginAt: true,
  createdAt: true,
} as const;

// Consulta o banco a cada chamada para valer logo ao rebaixar ou desativar um admin.
export async function requireAdmin(req: FastifyRequest, reply: FastifyReply) {
  const admin = await db.account.findFirst({
    where: { id: Number(req.user.sub), active: true, accountTypeId: ADMIN_TYPE },
    select: { id: true },
  });
  if (!admin) await reply.code(403).send({ error: "Acesso restrito a administradores." });
}

function knownError(error: unknown, reply: FastifyReply) {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2025") return reply.code(404).send({ error: "Registro não encontrado." });
    if (error.code === "P2002") return reply.code(409).send({ error: "Já existe um registro com estes dados." });
    if (error.code === "P2003") return reply.code(422).send({ error: "Referência inválida." });
  }
  throw error;
}

type Delegate = {
  create(args: { data: never }): Promise<unknown>;
  update(args: { where: { id: number }; data: never }): Promise<unknown>;
};

// Conteúdo não é apagado: alunos têm notas ligadas a ele. Para retirar, use active=false.
function contentRoutes(app: FastifyInstance, path: string, delegate: unknown, schema: z.ZodObject<z.ZodRawShape>) {
  const model = delegate as Delegate;
  const patch = schema.partial().strict();

  app.post(`/admin/${path}`, async (req, reply) => {
    const data = schema.parse(req.body);
    try {
      return reply.code(201).send(await model.create({ data: data as never }));
    } catch (error) {
      return knownError(error, reply);
    }
  });

  app.patch(`/admin/${path}/:id`, async (req, reply) => {
    const params = idParam.parse(req.params);
    // Os padrões do schema não se aplicam aqui: só muda o que foi enviado.
    const data = Object.fromEntries(Object.entries(patch.parse(req.body)).filter(([key]) => key in (req.body as object)));
    try {
      return await model.update({ where: { id: params.id }, data: data as never });
    } catch (error) {
      return knownError(error, reply);
    }
  });
}

export async function adminRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);
  app.addHook("preHandler", requireAdmin);

  // Alunos
  app.get("/admin/students", async (req) => {
    const { search, page, pageSize, typeId, store, companyId, dup, sort, dir } = listQuery.parse(req.query);
    // Usuários repetidos herdados do sistema antigo; o login por usuário não funciona para eles.
    const dupNames = (await db.account.groupBy({ by: ["username"], _count: { _all: true }, having: { username: { _count: { gt: 1 } } } })).map((r) => r.username);
    const where: Prisma.AccountWhereInput = {
      ...(dup ? { username: { in: dupNames } } : {}),
      ...(companyId ? { companyId } : {}),
      ...(typeId ? { accountTypeId: typeId } : {}),
      ...(store ? { store: { contains: store } } : {}),
      ...(search ? { OR: [{ name: { contains: search } }, { email: { contains: search } }, { username: { contains: search } }, { cpf: { contains: search } }] } : {}),
    };
    // Vazios no fim; o id desempata, para nenhum aluno repetir ou sumir entre as páginas.
    const nullable = sort === "email" || sort === "cell" || sort === "store" || sort === "lastLoginAt";
    const orderBy: Prisma.AccountOrderByWithRelationInput[] = [
      sort === "type" ? { accountType: { name: dir } } : { [sort]: nullable ? { sort: dir, nulls: "last" } : dir },
      { id: "asc" },
    ];
    const [total, students] = await Promise.all([
      db.account.count({ where }),
      db.account.findMany({ where, select: studentSelect, orderBy, skip: (page - 1) * pageSize, take: pageSize }),
    ]);
    const dupSet = new Set(dupNames.map((u) => u.toLowerCase()));
    return { total, page, pageSize, duplicates: dupNames.length, students: students.map((a) => ({ ...a, duplicateUsername: dupSet.has(a.username.toLowerCase()) })) };
  });

  app.get("/admin/states", async () => ({ states: await db.state.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }) }));

  app.get("/admin/stores", async () => {
    const rows = await db.account.groupBy({ by: ["store"], where: { store: { not: null } }, orderBy: { store: "asc" } });
    return { stores: rows.map((r) => r.store).filter(Boolean) };
  });

  app.get("/admin/students/:id", async (req, reply) => {
    const params = idParam.parse(req.params);
    const student = await db.account.findUnique({
      where: { id: params.id },
      select: {
        ...studentSelect,
        enrollments: { select: { active: true, createdAt: true, course: { select: { id: true, title: true } } } },
        enrollmentRequests: { select: { status: true, createdAt: true, course: { select: { id: true, title: true } } } },
        certificates: { select: { issued: true, course: { select: { id: true, title: true } } } },
      },
    });
    if (!student) return reply.code(404).send({ error: "Aluno não encontrado." });
    return { student };
  });

  app.patch("/admin/students/:id", async (req, reply) => {
    const params = idParam.parse(req.params);
    const data = studentSchema.parse(req.body);
    if (data.active === false && params.id === Number(req.user.sub)) {
      return reply.code(422).send({ error: "Você não pode desativar a própria conta." });
    }
    if (data.username && (await db.account.findFirst({ where: { username: data.username, id: { not: params.id } }, select: { id: true } }))) {
      return reply.code(409).send({ error: "Usuário já está em uso." });
    }
    // Coordenador precisa de empresa: sem ela a marca não vale.
    if (data.companyId === null) data.coordinator = false;
    if (data.coordinator) {
      const current = data.companyId ?? (await db.account.findUnique({ where: { id: params.id }, select: { companyId: true } }))?.companyId;
      if (!current) return reply.code(422).send({ error: "Escolha a empresa antes de marcar como coordenador." });
    }
    try {
      return { student: await db.account.update({ where: { id: params.id }, data, select: studentSelect }) };
    } catch (error) {
      return knownError(error, reply);
    }
  });

  // Entrar como o aluno: gera um ticket de 60s e uso único, trocado pelo site em /auth/impersonate.
  app.post("/admin/students/:id/impersonate", async (req, reply) => {
    const params = idParam.parse(req.params);
    const target = await db.account.findUnique({ where: { id: params.id }, select: { id: true, active: true, accountTypeId: true } });
    if (!target) return reply.code(404).send({ error: "Aluno não encontrado." });
    if (!target.active) return reply.code(422).send({ error: "A conta está desativada." });
    if (target.accountTypeId === ADMIN_TYPE) return reply.code(422).send({ error: "Não é possível entrar como outro administrador." });

    const adminId = Number(req.user.sub);
    const ticket = app.jwt.sign(
      { sub: String(target.id), type: target.accountTypeId, imp: adminId, purpose: "impersonate", jti: randomUUID() },
      { expiresIn: "60s" },
    );
    req.log.info({ adminId, studentId: target.id }, "admin entrou como aluno");
    return { url: `${env.SITE_URL}/entrar-como?ticket=${encodeURIComponent(ticket)}` };
  });

  // Contas: tipo (papel) e senha
  app.get("/admin/account-types", async () => ({
    types: await db.accountType.findMany({ orderBy: { id: "asc" }, select: { id: true, name: true } }),
  }));

  app.post("/admin/accounts", async (req, reply) => {
    const { password: plain, username, ...data } = accountCreateSchema.parse(req.body);
    const login = username ?? data.email;
    const conflict = await db.account.findFirst({ where: { OR: [{ email: data.email }, { username: login }] }, select: { email: true } });
    if (conflict) return reply.code(409).send({ error: conflict.email === data.email ? "E-mail já está em uso." : "Usuário já está em uso." });
    try {
      const account = await db.account.create({
        data: { ...data, username: login, passwordHash: await hashPassword(plain) },
        select: studentSelect,
      });
      return reply.code(201).send({ account });
    } catch (error) {
      return knownError(error, reply);
    }
  });

  app.patch("/admin/accounts/:id/access", async (req, reply) => {
    const params = idParam.parse(req.params);
    const { accountTypeId, password: plain } = accessSchema.parse(req.body);
    if (accountTypeId === undefined && plain === undefined) return reply.code(422).send({ error: "Nada para alterar." });
    if (accountTypeId !== undefined && params.id === Number(req.user.sub)) {
      return reply.code(422).send({ error: "Você não pode mudar o tipo da própria conta." });
    }
    try {
      const account = await db.account.update({
        where: { id: params.id },
        data: { ...(accountTypeId ? { accountTypeId } : {}), ...(plain ? { passwordHash: await hashPassword(plain) } : {}) },
        select: studentSelect,
      });
      return { account };
    } catch (error) {
      return knownError(error, reply);
    }
  });

  // Matrículas
  app.get("/admin/enrollment-requests", async (req) => {
    const { status } = requestQuery.parse(req.query);
    return {
      requests: await db.enrollmentRequest.findMany({
        where: { status },
        orderBy: { createdAt: "asc" },
        take: 500,
        select: {
          id: true,
          status: true,
          createdAt: true,
          account: { select: { id: true, name: true, email: true } },
          course: { select: { id: true, title: true } },
        },
      }),
    };
  });

  // Libera o acesso já na primeira chamada e aprova só a solicitação deste curso.
  app.post("/admin/enrollments", async (req, reply) => {
    const { accountId, courseId } = enrollmentSchema.parse(req.body);
    try {
      const enrollment = await db.$transaction(async (tx) => {
        await tx.enrollmentRequest.updateMany({ where: { accountId, courseId }, data: { status: "APPROVED" } });
        return tx.enrollment.upsert({
          where: { accountId_courseId: { accountId, courseId } },
          create: { accountId, courseId },
          update: { active: true },
        });
      });
      return reply.code(201).send({ enrollment });
    } catch (error) {
      return knownError(error, reply);
    }
  });

  app.delete("/admin/enrollments", async (req, reply) => {
    const { accountId, courseId } = enrollmentSchema.parse(req.body);
    const { count } = await db.enrollment.updateMany({ where: { accountId, courseId }, data: { active: false } });
    if (!count) return reply.code(404).send({ error: "Matrícula não encontrada." });
    return { revoked: true };
  });

  // Alunos com média para certificado. Como no resumo de notas: entram as aulas com média e a não feita vale zero.
  // Devolve null quando o curso não exige média.
  async function passingAccounts(courseId: number) {
    const course = await db.course.findUnique({ where: { id: courseId }, select: { average: true } });
    const required = Number(course?.average ?? 0);
    if (!required) return null;
    const lessons = await db.lesson.findMany({ where: { active: true, module: { courseId, active: true }, questions: { some: { active: true } } }, select: { id: true, average: true } });
    const withAverage = lessons.filter((l) => Number(l.average) !== 0);
    const counted = (withAverage.length ? withAverage : lessons).map((l) => l.id);
    const best = await db.attempt.groupBy({ by: ["accountId", "lessonId"], where: { status: "COMPLETED", lessonId: { in: counted } }, _max: { grade: true } });
    const sums = new Map<number, number>();
    for (const g of best) sums.set(g.accountId, (sums.get(g.accountId) ?? 0) + Number(g._max.grade ?? 0));
    return new Set([...sums].filter(([, sum]) => counted.length && Math.round((sum / counted.length) * 100) / 100 >= required).map(([id]) => id));
  }

  app.put("/admin/certificates", async (req, reply) => {
    const { accountId, courseId, issued } = certificateSchema.parse(req.body);
    try {
      // A data só muda quando a situação muda: marcar de novo não altera a emissão.
      const current = await db.certificate.findUnique({ where: { accountId_courseId: { accountId, courseId } } });
      if (current?.issued === issued) return { certificate: current };
      // Desmarcar é sempre permitido; certificar exige a média do curso.
      if (issued) {
        const passing = await passingAccounts(courseId);
        if (passing && !passing.has(accountId)) return reply.code(422).send({ error: "O aluno não tem a média do curso para ser certificado." });
      }
      const issuedAt = issued ? new Date() : null;
      return {
        certificate: await db.certificate.upsert({
          where: { accountId_courseId: { accountId, courseId } },
          create: { accountId, courseId, issued, issuedAt },
          update: { issued, issuedAt },
        }),
      };
    } catch (error) {
      return knownError(error, reply);
    }
  });

  // Exceção ao limite de 3 tentativas: `extra` tentativas a mais para o aluno nesta aula (0 remove).
  app.put("/admin/attempt-extras", async (req, reply) => {
    const { accountId, lessonId, extra } = attemptExtraSchema.parse(req.body);
    try {
      return {
        attemptExtra: await db.attemptExtra.upsert({
          where: { accountId_lessonId: { accountId, lessonId } },
          create: { accountId, lessonId, extra },
          update: { extra },
        }),
      };
    } catch (error) {
      return knownError(error, reply);
    }
  });

  // Conteúdo
  app.get("/admin/courses", async () => {
    const [courses, lessons, attempts, enrollments] = await Promise.all([
      db.course.findMany({
        orderBy: { title: "asc" },
        select: { id: true, title: true, active: true, average: true, price: true, workload: true, imageId: true, _count: { select: { modules: true, enrollments: { where: { active: true } } } } },
      }),
      db.lesson.findMany({
        where: { active: true, module: { active: true }, questions: { some: { active: true } } },
        select: { id: true, module: { select: { courseId: true } } },
      }),
      db.attempt.groupBy({ by: ["accountId", "lessonId"], where: { status: "COMPLETED" } }),
      db.enrollment.findMany({
        where: { active: true },
        orderBy: { createdAt: "desc" },
        select: { courseId: true, account: { select: { id: true, name: true, imageId: true } } },
      }),
    ]);
    // Rostos dos alunos na listagem: até 4 por curso, quem tem foto primeiro, depois os mais recentes.
    const faces = new Map<number, { id: number; name: string; imageId: number | null }[]>();
    for (const e of [...enrollments].sort((a, b) => Number(!!b.account.imageId) - Number(!!a.account.imageId))) {
      const list = faces.get(e.courseId) ?? [];
      if (list.length < 4) faces.set(e.courseId, [...list, e.account]);
    }
    // Concluiu: fez todas as avaliações ativas do curso, como no relatório de notas.
    const courseOf = new Map(lessons.map((l) => [l.id, l.module.courseId]));
    const total = new Map<number, number>();
    for (const id of courseOf.values()) total.set(id, (total.get(id) ?? 0) + 1);
    const done = new Map<number, Map<number, number>>();
    for (const a of attempts) {
      const id = courseOf.get(a.lessonId);
      if (id === undefined) continue;
      const byAccount = done.get(id) ?? new Map<number, number>();
      done.set(id, byAccount.set(a.accountId, (byAccount.get(a.accountId) ?? 0) + 1));
    }
    return {
      // Sem avaliações não há como saber quem concluiu.
      courses: courses.map((c) => ({ ...c, students: faces.get(c.id) ?? [], completed: total.has(c.id) ? [...(done.get(c.id)?.values() ?? [])].filter((n) => n === total.get(c.id)).length : null })),
    };
  });

  // Inclui itens inativos e o gabarito, por isso só existe no admin.
  app.get("/admin/courses/:id", async (req, reply) => {
    const params = idParam.parse(req.params);
    const course = await db.course.findUnique({
      where: { id: params.id },
      include: { hotsite: true, modules: { orderBy: { title: "asc" }, include: { lessons: { orderBy: [{ sortOrder: "asc" }, { title: "asc" }] } } } },
    });
    if (!course) return reply.code(404).send({ error: "Curso não encontrado." });
    return { course };
  });

  app.get("/admin/lessons/:id/questions", async (req) => {
    const params = idParam.parse(req.params);
    return {
      questions: await db.question.findMany({
        where: { lessonId: params.id },
        orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
        include: { answers: { orderBy: { title: "asc" } } },
      }),
    };
  });

  contentRoutes(app, "courses", db.course, courseSchema as never);
  contentRoutes(app, "modules", db.module, moduleSchema as never);
  contentRoutes(app, "lessons", db.lesson, lessonSchema as never);
  contentRoutes(app, "questions", db.question, questionSchema as never);
  contentRoutes(app, "answers", db.answer, answerSchema as never);

  // Relatório de notas: maior nota por aluno e aula
  app.get("/admin/reports/grades", async (req, reply) => {
    const { courseId } = reportQuery.parse(req.query);
    const course = await db.course.findUnique({ where: { id: courseId }, select: { id: true, title: true } });
    if (!course) return reply.code(404).send({ error: "Curso não encontrado." });

    const rows = await db.$queryRaw<{ accountId: number; name: string; email: string | null; lessonId: number; lesson: string; best: unknown; passingGrade: unknown; attempts: bigint; extra: unknown }[]>`
      SELECT ac.id AS accountId, ac.name, ac.email, l.id AS lessonId, l.title AS lesson, MAX(at.grade) AS best, l.average AS passingGrade, COUNT(*) AS attempts,
        MAX(COALESCE(ex.extra, 0)) AS extra
      FROM attempts at
      JOIN lessons l ON l.id = at.lesson_id
      JOIN modules m ON m.id = l.module_id
      JOIN accounts ac ON ac.id = at.account_id
      LEFT JOIN attempt_extras ex ON ex.account_id = at.account_id AND ex.lesson_id = at.lesson_id
      WHERE m.course_id = ${courseId} AND at.status = 'COMPLETED'
      GROUP BY ac.id, ac.name, ac.email, l.id, l.title, l.average
      ORDER BY ac.name, l.sort_order, l.title`;

    return {
      course,
      rows: rows.map((r) => ({ ...r, accountId: Number(r.accountId), lessonId: Number(r.lessonId), best: r.best === null ? null : Number(r.best), attempts: Number(r.attempts), extra: Number(r.extra), passingGrade: Number(r.passingGrade) })),
    };
  });

  // Alunos por curso: matrículas (liberadas ou revogadas) e solicitações pendentes, um registro por aluno.
  app.get("/admin/reports/students", async (req, reply) => {
    const { courseId } = reportQuery.parse(req.query);
    const account = {
      select: { id: true, name: true, active: true, accountTypeId: true, coordinator: true, imageId: true, email: true, phone: true, cell: true, city: true, stateId: true, store: true, lastLoginAt: true, certificates: { where: { courseId, issued: true }, select: { id: true } } },
    } as const;
    const [course, enrollments, requests] = await Promise.all([
      db.course.findUnique({ where: { id: courseId }, select: { id: true, title: true, average: true } }),
      db.enrollment.findMany({ where: { courseId }, select: { active: true, createdAt: true, account } }),
      db.enrollmentRequest.findMany({ where: { courseId, status: "PENDING" }, select: { createdAt: true, account } }),
    ]);
    if (!course) return reply.code(404).send({ error: "Curso não encontrado." });

    // Progresso: aula sem média conta como feita; as demais, quando a avaliação foi feita.
    const lessons = await db.lesson.findMany({ where: { active: true, module: { courseId, active: true } }, select: { id: true, average: true, _count: { select: { questions: { where: { active: true } } } } } });
    const best = await db.attempt.groupBy({ by: ["accountId", "lessonId"], where: { status: "COMPLETED", lessonId: { in: lessons.map((l) => l.id) } }, _max: { grade: true } });
    const required = new Map(lessons.map((l) => [l.id, Number(l.average)]));
    const free = lessons.filter((l) => Number(l.average) === 0).length;
    const opened = await db.accessLog.groupBy({ by: ["accountId", "lessonId"], where: { lessonId: { in: lessons.map((l) => l.id) } } });
    const seen = new Map<number, Set<number>>();
    for (const o of [...opened, ...best]) if (o.accountId !== null) seen.set(o.accountId, (seen.get(o.accountId) ?? new Set<number>()).add(o.lessonId!));
    const passed = new Map<number, number>();
    const below = new Map<number, number>();
    for (const g of best) {
      const average = required.get(g.lessonId)!;
      if (average === 0 || g._max.grade === null) continue;
      const target = Number(g._max.grade) >= average ? passed : below;
      target.set(g.accountId, (target.get(g.accountId) ?? 0) + 1);
    }

    // Média do curso: só aparece para quem fez todas as avaliações. Como no resumo de notas, entram as aulas com média.
    const assessed = lessons.filter((l) => l._count.questions > 0);
    const withAverage = assessed.filter((l) => Number(l.average) !== 0);
    const counted = withAverage.length ? withAverage : assessed;
    const gradeOf = new Map(best.map((g) => [`${g.accountId}-${g.lessonId}`, Number(g._max.grade ?? 0)]));
    const finalAverage = (accountId: number) => {
      if (!assessed.length || !assessed.every((l) => gradeOf.has(`${accountId}-${l.id}`))) return null;
      return Math.round((counted.reduce((sum, l) => sum + gradeOf.get(`${accountId}-${l.id}`)!, 0) / counted.length) * 100) / 100;
    };

    const passing = await passingAccounts(courseId);
    const row = (a: (typeof requests)[number]["account"], status: "ACTIVE" | "REVOKED" | "PENDING", since: Date) => ({
      accountId: a.id, name: a.name, accountTypeId: a.accountTypeId, coordinator: a.coordinator, imageId: a.imageId, email: a.email, phone: a.cell || a.phone, city: a.city, state: a.stateId, store: a.store,
      status, since, lastLoginAt: a.lastLoginAt, certificate: a.certificates.length > 0,
      completedLessons: free + (passed.get(a.id) ?? 0) + (below.get(a.id) ?? 0), totalLessons: lessons.length, belowAverage: below.get(a.id) ?? 0, accessedLessons: seen.get(a.id)?.size ?? 0, average: finalAverage(a.id), canCertify: !passing || passing.has(a.id),
      canImpersonate: a.active && a.accountTypeId !== ADMIN_TYPE,
    });
    const rows = new Map(enrollments.map((e) => [e.account.id, row(e.account, e.active ? "ACTIVE" : "REVOKED", e.createdAt)]));
    // Quem teve o acesso revogado e pediu de novo aparece como pendente; quem já tem acesso continua liberado.
    for (const r of requests) if (rows.get(r.account.id)?.status !== "ACTIVE") rows.set(r.account.id, row(r.account, "PENDING", r.createdAt));
    return { course: { ...course, average: Number(course.average) }, rows: [...rows.values()].sort((a, b) => a.name.localeCompare(b.name, "pt-BR")) };
  });

  // Notas por aluno: quem tem acesso e quem já fez alguma avaliação do curso.
  app.get("/admin/reports/course-grades", async (req, reply) => {
    const { courseId } = reportQuery.parse(req.query);
    const course = await db.course.findUnique({ where: { id: courseId }, select: { id: true, title: true, average: true } });
    if (!course) return reply.code(404).send({ error: "Curso não encontrado." });
    const modules = await db.module.findMany({
      where: { courseId, active: true },
      orderBy: { title: "asc" },
      select: {
        title: true,
        lessons: {
          where: { active: true },
          orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
          select: { id: true, title: true, average: true, _count: { select: { questions: { where: { active: true } } } } },
        },
      },
    });
    // allLessons alimenta os relatórios; lessons (só com avaliação) continua valendo para contagens e médias.
    const allLessons = modules.flatMap((m) => m.lessons.map((l) => ({ id: l.id, title: l.title, module: m.title, passingGrade: Number(l.average), hasAssessment: l._count.questions > 0 })));
    const lessons = allLessons.filter((l) => l.hasAssessment);
    const [enrollments, grades, extras] = await Promise.all([
      db.enrollment.findMany({ where: { courseId }, select: { accountId: true, active: true } }),
      db.attempt.groupBy({
        by: ["accountId", "lessonId"],
        where: { status: "COMPLETED", lessonId: { in: lessons.map((l) => l.id) } },
        _max: { grade: true },
        _count: { _all: true },
      }),
      db.attemptExtra.findMany({ where: { extra: { gt: 0 }, lessonId: { in: lessons.map((l) => l.id) } }, select: { accountId: true, lessonId: true, extra: true } }),
    ]);
    // Último acesso de cada aluno a cada aula.
    const opened = await db.accessLog.groupBy({ by: ["accountId", "lessonId"], where: { lessonId: { in: allLessons.map((l) => l.id) } }, _max: { createdAt: true } });
    const bestGradeOf = new Map<string, number>();
    // Data da tentativa de maior nota (a mais recente, se houver empate).
    const bestAttempts = await db.attempt.findMany({
      where: { status: "COMPLETED", grade: { not: null }, lessonId: { in: lessons.map((l) => l.id) } },
      select: { accountId: true, lessonId: true, grade: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    });
    const bestAt = new Map<string, Date>();
    for (const a of bestAttempts) {
      const key = `${a.accountId}-${a.lessonId}`;
      const current = bestAt.get(key);
      const grade = Number(a.grade);
      // Ordem crescente de data: a última nota igual à maior vence o empate.
      if (!current || grade >= Number(bestGradeOf.get(key) ?? 0)) { bestAt.set(key, a.createdAt); bestGradeOf.set(key, grade); }
    }
    const active = new Set(enrollments.filter((e) => e.active).map((e) => e.accountId));
    const accounts = await db.account.findMany({
      where: { id: { in: [...new Set([...active, ...grades.map((g) => g.accountId)])] } },
      select: { id: true, name: true, accountTypeId: true, coordinator: true, email: true, imageId: true, cpf: true, phone: true, cell: true, store: true, city: true, stateId: true },
    });
    // Como no progresso do aluno: só aulas com média entram, e a não feita vale zero.
    const withAverage = lessons.filter((l) => l.passingGrade !== 0);
    const counted = new Set((withAverage.length ? withAverage : lessons).map((l) => l.id));
    const mean = (sum: number, n: number) => (n ? Math.round((sum / n) * 100) / 100 : null);

    const students = accounts.map((a) => {
      const mine = grades.filter((g) => g.accountId === a.id).map((g) => ({ lessonId: g.lessonId, best: g._max.grade === null ? null : Number(g._max.grade), attempts: g._count._all, bestAt: bestAt.get(`${a.id}-${g.lessonId}`)?.toISOString() ?? null }));
      const scored = mine.filter((g) => counted.has(g.lessonId));
      const sum = scored.reduce((acc, g) => acc + (g.best ?? 0), 0);
      // Quem fez a avaliação acessou a aula, mesmo sem registro no log.
      const accessed = new Map(mine.map((g) => [g.lessonId, g.bestAt]));
      for (const o of opened) if (o.accountId === a.id) accessed.set(o.lessonId!, o._max.createdAt?.toISOString() ?? null);
      return { accessed: [...accessed].map(([lessonId, at]) => ({ lessonId, at })), accountId: a.id, name: a.name, accountTypeId: a.accountTypeId, coordinator: a.coordinator, imageId: a.imageId, email: a.email, cpf: a.cpf, phone: a.cell || a.phone, store: a.store, city: a.city, state: a.stateId, active: active.has(a.id), done: mine.length,
        // Mesma regra do progresso: aula sem média conta como feita; as demais, quando a avaliação foi feita.
        completedLessons: allLessons.filter((l) => l.passingGrade === 0 || mine.some((g) => g.lessonId === l.id)).length,
        belowAverage: allLessons.filter((l) => l.passingGrade !== 0 && mine.some((g) => g.lessonId === l.id && g.best !== null && g.best < l.passingGrade)).length,
        average: mean(sum, counted.size), doneAverage: mean(sum, scored.length), grades: mine, extras: extras.filter((x) => x.accountId === a.id).map(({ lessonId, extra }) => ({ lessonId, extra })) };
    });
    return { course: { ...course, average: Number(course.average) }, lessons, allLessons, students: students.sort((a, b) => a.name.localeCompare(b.name, "pt-BR")) };
  });

  app.get("/admin/reports/summary", async () => {
    const recent = { createdAt: { gte: new Date(Date.now() - 30 * 86_400_000) } };
    const [students, activeEnrollments, pendingRequests, certificates, total, approved] = await Promise.all([
      db.account.count({ where: { accountTypeId: 3, active: true } }),
      db.enrollment.count({ where: { active: true } }),
      db.enrollmentRequest.count({ where: { status: "PENDING" } }),
      db.certificate.count({ where: { issued: true } }),
      db.enrollmentRequest.count({ where: recent }),
      db.enrollmentRequest.count({ where: { ...recent, status: "APPROVED" } }),
    ]);
    return { students, activeEnrollments, pendingRequests, certificates, requestsMonth: { total, approved } };
  });
}
