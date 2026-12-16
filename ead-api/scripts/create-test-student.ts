// Cria (ou atualiza) um aluno de teste com acesso a um curso, para conferir a área do aluno.
// Uso: npm run test-student
// Lê TEST_STUDENT_EMAIL e TEST_STUDENT_PASSWORD do .env; se faltar a senha, gera uma e grava no .env.
// TEST_STUDENT_COURSE_ID (opcional) escolhe o curso; sem ele, usa o curso ativo com mais módulos.
// Obs.: o import-legacy recria o banco novo, então rode este script de novo depois de importar.
import "dotenv/config";
import { randomBytes } from "node:crypto";
import { appendFileSync } from "node:fs";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const STUDENT_TYPE = 3;
const email = (process.env.TEST_STUDENT_EMAIL || "aluno.teste@ead.test").toLowerCase();
let password = process.env.TEST_STUDENT_PASSWORD;
if (!password) {
  password = randomBytes(9).toString("base64url");
  appendFileSync(".env", `\n# Aluno de teste (scripts/create-test-student.ts)\nTEST_STUDENT_EMAIL=${email}\nTEST_STUDENT_PASSWORD=${password}\n`);
}

const url = process.env.DATABASE_URL_NEW!.replace(/^mysql:/, "mariadb:");
const db = new PrismaClient({ adapter: new PrismaMariaDb(url) });

async function main() {
  const courseId = process.env.TEST_STUDENT_COURSE_ID
    ? Number(process.env.TEST_STUDENT_COURSE_ID)
    : (await db.course.findMany({
        where: { active: true },
        select: { id: true, _count: { select: { modules: true } } },
        orderBy: { modules: { _count: "desc" } },
        take: 1,
      }))[0]?.id;
  if (!courseId) throw new Error("Nenhum curso ativo encontrado.");

  const data = { passwordHash: await bcrypt.hash(password!, 12), active: true };
  const existing = await db.account.findFirst({ where: { email }, select: { id: true } });
  const account = existing
    ? await db.account.update({ where: { id: existing.id }, data, select: { id: true } })
    : await db.account.create({
        data: { ...data, email, username: "alunoteste", name: "Aluno Teste", accountTypeId: STUDENT_TYPE },
        select: { id: true },
      });

  await db.enrollment.upsert({
    where: { accountId_courseId: { accountId: account.id, courseId } },
    create: { accountId: account.id, courseId },
    update: { active: true },
  });
  const course = await db.course.findUnique({ where: { id: courseId }, select: { title: true } });
  console.log(`Aluno de teste pronto: conta ${account.id}, curso ${courseId} (${course?.title}). Credenciais no .env.`);
}

main().finally(() => db.$disconnect());
