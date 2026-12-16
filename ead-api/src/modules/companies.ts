import { Prisma } from "@prisma/client";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { db } from "../db";
import { requireAdmin } from "./admin";
import { courseProgress } from "./progress";
import { teamPdf } from "../team-pdf";
import { hashPassword } from "../password";
import { formatPhone } from "../phone";

// Conta do tipo Tutor vale como coordenador, mesmo sem a marca na ficha.
const TUTOR_TYPE = 4;
// O coordenador só troca a senha de alunos, nunca de admin, professor ou outro tutor.
const STUDENT_TYPE = 3;

const idParam = z.object({ id: z.coerce.number().int().positive() });
const nameSchema = z.object({ name: z.string().trim().min(1).max(200) });
const passwordSchema = z.object({ password: z.string().min(6, "A senha precisa ter pelo menos 6 caracteres.").max(72) });
const mergeSchema = z.object({ intoId: z.number().int().positive() });

function conflict(error: unknown, reply: FastifyReply) {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") return reply.code(409).send({ error: "Já existe uma empresa com este nome." });
    if (error.code === "P2025") return reply.code(404).send({ error: "Empresa não encontrada." });
  }
  throw error;
}

/** Cadastro de empresas no painel. */
export async function adminCompanyRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);
  app.addHook("preHandler", requireAdmin);

  app.get("/admin/companies", async () => {
    const [companies, coordinators] = await Promise.all([
      db.company.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, _count: { select: { accounts: true } } } }),
      db.account.findMany({ where: { companyId: { not: null }, OR: [{ coordinator: true }, { accountTypeId: TUTOR_TYPE }] }, select: { id: true, name: true, companyId: true }, orderBy: { name: "asc" } }),
    ]);
    return {
      companies: companies.map((c) => ({ id: c.id, name: c.name, students: c._count.accounts, coordinators: coordinators.filter((a) => a.companyId === c.id).map(({ id, name }) => ({ id, name })) })),
    };
  });

  app.post("/admin/companies", async (req, reply) => {
    const { name } = nameSchema.parse(req.body);
    try {
      return { company: await db.company.create({ data: { name }, select: { id: true, name: true } }) };
    } catch (error) {
      return conflict(error, reply);
    }
  });

  app.patch("/admin/companies/:id", async (req, reply) => {
    const { id } = idParam.parse(req.params);
    const { name } = nameSchema.parse(req.body);
    try {
      return { company: await db.company.update({ where: { id }, data: { name }, select: { id: true, name: true } }) };
    } catch (error) {
      return conflict(error, reply);
    }
  });

  // Junta duas grafias da mesma empresa: alunos e grafias do "loja" passam para a outra, e esta é apagada.
  app.post("/admin/companies/:id/merge", async (req, reply) => {
    const { id } = idParam.parse(req.params);
    const { intoId } = mergeSchema.parse(req.body);
    if (id === intoId) return reply.code(422).send({ error: "Escolha outra empresa." });
    const found = await db.company.count({ where: { id: { in: [id, intoId] } } });
    if (found !== 2) return reply.code(404).send({ error: "Empresa não encontrada." });
    await db.$transaction([
      db.account.updateMany({ where: { companyId: id }, data: { companyId: intoId } }),
      db.companyAlias.updateMany({ where: { companyId: id }, data: { companyId: intoId } }),
      db.company.delete({ where: { id } }),
    ]);
    return { ok: true };
  });

  // Os alunos ficam sem empresa e perdem a marca de coordenador.
  app.delete("/admin/companies/:id", async (req, reply) => {
    const { id } = idParam.parse(req.params);
    try {
      await db.$transaction([
        db.account.updateMany({ where: { companyId: id }, data: { coordinator: false } }),
        db.company.delete({ where: { id } }),
      ]);
      return { ok: true };
    } catch (error) {
      return conflict(error, reply);
    }
  });
}

/** Coordenador ativo com empresa. Consulta o banco a cada chamada para valer logo ao tirar a marca. */
async function coordinatorCompany(req: FastifyRequest, reply: FastifyReply) {
  const me = await db.account.findFirst({
    where: { id: Number(req.user.sub), active: true, companyId: { not: null }, OR: [{ coordinator: true }, { accountTypeId: TUTOR_TYPE }] },
    select: { companyId: true, company: { select: { name: true } } },
  });
  if (!me) {
    await reply.code(403).send({ error: "Acesso restrito a coordenadores." });
    return null;
  }
  return { id: me.companyId!, name: me.company!.name };
}

/** Acompanhamento da equipe: só leitura, só alunos ativos da empresa do coordenador (ele mesmo aparece marcado como "me"). */
export async function teamRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);

  // Cursos em que a equipe tem acesso, com a quantidade de alunos.
  app.get("/me/team", async (req, reply) => {
    const company = await coordinatorCompany(req, reply);
    if (!company) return;
    const rows = await db.enrollment.groupBy({ by: ["courseId"], where: { active: true, account: { companyId: company.id, active: true } }, _count: { _all: true } });
    const courses = await db.course.findMany({ where: { id: { in: rows.map((r) => r.courseId) } }, select: { id: true, title: true }, orderBy: { title: "asc" } });
    return { company, courses: courses.map((c) => ({ ...c, students: rows.find((r) => r.courseId === c.id)!._count._all })) };
  });

  // Dados da equipe num curso; responde o erro e devolve undefined quando não pode ver.
  async function teamCourse(req: FastifyRequest, reply: FastifyReply) {
    const company = await coordinatorCompany(req, reply);
    if (!company) return;
    const { id: courseId } = idParam.parse(req.params);
    const course = await db.course.findUnique({ where: { id: courseId }, select: { id: true, title: true, average: true } });
    if (!course) {
      await reply.code(404).send({ error: "Curso não encontrado." });
      return;
    }
    const members = await db.account.findMany({
      where: { companyId: company.id, active: true, enrollments: { some: { courseId, active: true } } },
      // Perfil para o coordenador: contato e cursos. CPF e endereço ficam de fora.
      select: {
        id: true, name: true, accountTypeId: true, coordinator: true, imageId: true, lastLoginAt: true, createdAt: true, email: true, cell: true, phone: true, city: true, stateId: true,
        certificates: { where: { courseId, issued: true }, select: { id: true } },
        enrollments: { where: { active: true }, select: { course: { select: { id: true, title: true } } }, orderBy: { course: { title: "asc" } } },
      },
      orderBy: { name: "asc" },
    });
    // Mesmo cálculo da tela do próprio aluno; equipes são pequenas, então uma consulta por aluno basta.
    const students = await Promise.all(
      members.map(async (m) => {
        const p = await courseProgress(m.id, courseId);
        const graded = p.modules.flatMap((mod) => mod.lessons).filter((l) => l.hasAssessment);
        const done = graded.filter((l) => l.bestGrade !== null);
        return {
          id: m.id, me: m.id === Number(req.user.sub), coordinator: m.coordinator || m.accountTypeId === TUTOR_TYPE, name: m.name, imageId: m.imageId, lastLoginAt: m.lastLoginAt, certificate: m.certificates.length > 0,
          profile: { email: m.email, cell: formatPhone(m.cell), phone: formatPhone(m.phone), city: m.city, state: m.stateId, createdAt: m.createdAt, courses: m.enrollments.map((e) => e.course) },
          started: p.started, progress: p.progress, completedLessons: p.completedLessons, totalLessons: p.totalLessons, belowAverage: p.belowAverage,
          assessmentsDone: done.length, assessmentsTotal: graded.length,
          average: done.length ? Math.round((done.reduce((s, l) => s + l.bestGrade!, 0) / done.length) * 100) / 100 : null,
          modules: p.modules.map((mod) => ({ id: mod.id, title: mod.title, lessons: mod.lessons.map(({ id, title, completed, bestGrade, passingGrade, hasAssessment }) => ({ id, title, completed, bestGrade, passingGrade, hasAssessment })) })),
        };
      }),
    );
    return { company, course: { ...course, average: Number(course.average) }, students };
  }

  app.get("/me/team/courses/:id", async (req, reply) => teamCourse(req, reply));

  // Nova senha para um aluno da equipe (ex.: esqueceu e não tem acesso ao e-mail). Só alunos ativos da mesma empresa.
  app.post("/me/team/students/:id/password", { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } }, async (req, reply) => {
    const company = await coordinatorCompany(req, reply);
    if (!company) return;
    const { id } = idParam.parse(req.params);
    const { password } = passwordSchema.parse(req.body);
    const student = await db.account.findFirst({
      where: { id, companyId: company.id, active: true, accountTypeId: STUDENT_TYPE, coordinator: false, NOT: { id: Number(req.user.sub) } },
      select: { id: true },
    });
    if (!student) return reply.code(404).send({ error: "Aluno não encontrado na sua equipe." });
    await db.account.update({ where: { id }, data: { passwordHash: await hashPassword(password) } });
    req.log.info({ coordinator: req.user.sub, student: id }, "senha trocada pelo coordenador");
    return { message: "Senha alterada. Passe a nova senha ao aluno." };
  });

  // Mesmo relatório em PDF, aberto no visualizador do navegador.
  app.get("/me/team/courses/:id/pdf", async (req, reply) => {
    const data = await teamCourse(req, reply);
    if (!data) return;
    // ?aluno=id: relatório de um aluno só (precisa ser da equipe).
    const { aluno } = z.object({ aluno: z.coerce.number().int().positive().optional() }).parse(req.query);
    const students = aluno ? data.students.filter((s) => s.id === aluno) : data.students;
    if (aluno && !students.length) return reply.code(404).send({ error: "Aluno não encontrado na sua equipe." });
    const pdf = await teamPdf({ ...data, students }, aluno ? students[0].name : undefined);
    const name = aluno ? `relatorio-aluno-${aluno}` : `relatorio-equipe-${data.course.id}`;
    return reply.type("application/pdf").header("content-disposition", `inline; filename="${name}.pdf"`).send(pdf);
  });
}
