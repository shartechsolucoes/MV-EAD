// Roda contra o banco novo e remove os dados de teste ao final.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { buildApp } from "../src/app";
import { db } from "../src/db";
import { hashPassword } from "../src/password";

const stamp = Date.now();
const emails = [`aval${stamp}@example.com`, `outro${stamp}@example.com`];
const password = "segredo123";
let app: Awaited<ReturnType<typeof buildApp>>;
let token: string;
let otherToken: string;
let accountId: number;
let otherId: number;
let lessonId: number;
let courseId: number;

const call = (method: "GET" | "POST" | "PATCH", url: string, tk?: string, payload?: object) =>
  app.inject({ method, url, payload, headers: tk ? { authorization: `Bearer ${tk}` } : {} });

async function runAttempt(pickCorrect: boolean) {
  const attemptId = (await call("POST", `/lessons/${lessonId}/attempts`, token)).json().attemptId;
  let last: { completed: boolean; grade?: number } = { completed: false };
  while (!last.completed) {
    const { question } = (await call("GET", `/attempts/${attemptId}/next-question`, token)).json();
    assert.equal(JSON.stringify(question).includes("score"), false, "não pode expor o gabarito");
    const options = await db.answer.findMany({ where: { questionId: question.id, active: true }, select: { id: true, score: true } });
    const pick = options.find((o) => (o.score !== 0) === pickCorrect) ?? options[0];
    const res = await call("POST", `/attempts/${attemptId}/answers`, token, { questionId: question.id, answerId: pick.id });
    assert.equal(res.statusCode, 200);
    last = res.json();
  }
  return { attemptId, grade: last.grade };
}

before(async () => {
  app = await buildApp(false);
  const question = await db.question.findFirstOrThrow({
    where: { active: true, answers: { some: { active: true, score: { not: 0 } } }, lesson: { active: true, module: { active: true, course: { active: true } } } },
    select: { lessonId: true, lesson: { select: { module: { select: { courseId: true } } } } },
  });
  lessonId = question.lessonId;
  courseId = question.lesson.module.courseId;

  const passwordHash = await hashPassword(password);
  const make = (email: string, i: number) => db.account.create({ data: { username: `aval${i}${stamp}`, email, name: "Teste", accountTypeId: 3, passwordHash } });
  accountId = (await make(emails[0], 0)).id;
  otherId = (await make(emails[1], 1)).id;
  await db.enrollment.create({ data: { accountId, courseId } });

  token = (await call("POST", "/auth/login", undefined, { login: emails[0], password })).json().token;
  otherToken = (await call("POST", "/auth/login", undefined, { login: emails[1], password })).json().token;
});

after(async () => {
  const where = { accountId: { in: [accountId, otherId] } };
  await db.attempt.deleteMany({ where });
  await db.enrollment.deleteMany({ where });
  await db.account.deleteMany({ where: { id: { in: [accountId, otherId] } } });
  await app.close();
  await db.$disconnect();
});

test("aluno sem matrícula não acessa a avaliação", async () => {
  assert.equal((await call("GET", `/lessons/${lessonId}/assessment`, otherToken)).statusCode, 403);
  assert.equal((await call("POST", `/lessons/${lessonId}/attempts`, otherToken)).statusCode, 403);
  assert.equal((await call("GET", `/courses/${courseId}/progress`, otherToken)).statusCode, 403);
  assert.equal((await call("GET", `/lessons/${lessonId}/assessment`)).statusCode, 401);
});

test("nota, limite de tentativas, maior nota e isolamento", async () => {
  const first = await runAttempt(true);
  assert.ok(first.grade! > 0 && first.grade! <= 10);

  assert.equal((await call("GET", `/attempts/${first.attemptId}/result`, otherToken)).statusCode, 404);
  assert.equal((await call("GET", `/attempts/${first.attemptId}/next-question`, otherToken)).statusCode, 404);
  assert.equal((await call("POST", `/attempts/${first.attemptId}/answers`, otherToken, { questionId: 1, answerId: 1 })).statusCode, 404);

  const result = (await call("GET", `/attempts/${first.attemptId}/result`, token)).json();
  assert.ok(result.answers.length > 0);

  await runAttempt(false);
  const third = await call("POST", `/lessons/${lessonId}/attempts`, token);
  assert.equal(third.statusCode, 201);

  // Resposta de outra pergunta da base é recusada.
  const foreign = await db.answer.findFirstOrThrow({ where: { question: { lessonId: { not: lessonId } } }, select: { id: true, questionId: true } });
  assert.equal((await call("POST", `/attempts/${third.json().attemptId}/answers`, token, { questionId: foreign.questionId, answerId: foreign.id })).statusCode, 422);

  await db.attempt.delete({ where: { id: third.json().attemptId } });
  await runAttempt(false);
  assert.equal((await call("POST", `/lessons/${lessonId}/attempts`, token)).statusCode, 403);

  const status = (await call("GET", `/lessons/${lessonId}/assessment`, token)).json();
  assert.equal(status.attemptsUsed, 3);
  assert.equal(status.canAttempt, false);
  assert.equal(status.bestGrade, first.grade);
  assert.equal(typeof status.passingGrade, "number");

  // Exceção liberada pelo admin: uma tentativa a mais.
  await db.attemptExtra.create({ data: { accountId, lessonId, extra: 1 } });
  const extra = (await call("GET", `/lessons/${lessonId}/assessment`, token)).json();
  assert.equal(extra.maxAttempts, 4);
  assert.equal(extra.canAttempt, true);
  const fourth = await call("POST", `/lessons/${lessonId}/attempts`, token);
  assert.equal(fourth.statusCode, 201);
  await db.attempt.delete({ where: { id: fourth.json().attemptId } });
  await db.attemptExtra.deleteMany({ where: { accountId } });

  const progress = (await call("GET", `/courses/${courseId}/progress`, token));
  assert.equal(progress.statusCode, 200);
  const lesson = progress.json().modules.flatMap((m: { lessons: { id: number; bestGrade: number; completed: boolean }[] }) => m.lessons).find((l: { id: number }) => l.id === lessonId);
  assert.equal(lesson.bestGrade, first.grade);
  assert.equal(lesson.completed, true, "avaliação feita conta a aula como concluída");
  assert.equal(lesson.locked, false, "aula com tentativa concluída nunca fica bloqueada");
});

test("avaliação com todas as perguntas de uma vez", async () => {
  await db.enrollment.create({ data: { accountId: otherId, courseId } });
  const attemptId = (await call("POST", `/lessons/${lessonId}/attempts`, otherToken)).json().attemptId;
  const url = `/attempts/${attemptId}`;

  const { questions } = (await call("GET", `${url}/questions`, otherToken)).json();
  assert.ok(questions.length > 0);
  assert.equal(JSON.stringify(questions).includes("score"), false, "não pode expor o gabarito");
  assert.equal((await call("GET", `${url}/questions`, token)).statusCode, 404);

  const answers = questions.map((q: { id: number; answers: { id: number }[] }) => ({ questionId: q.id, answerId: q.answers[0].id }));
  if (answers.length > 1) {
    assert.equal((await call("POST", `${url}/submit`, otherToken, { answers: answers.slice(1) })).statusCode, 422);
    assert.equal(await db.attemptAnswer.count({ where: { attemptId } }), 0, "envio incompleto não grava nada");
  }
  assert.equal((await call("POST", `${url}/submit`, otherToken, { answers: [{ ...answers[0], answerId: 999999999 }, ...answers.slice(1)] })).statusCode, 422);
  assert.equal((await call("POST", `${url}/submit`, token, { answers })).statusCode, 404);

  const done = await call("POST", `${url}/submit`, otherToken, { answers });
  assert.equal(done.statusCode, 200);
  assert.equal(done.json().completed, true);
  assert.equal(typeof done.json().grade, "number");
  assert.equal((await call("POST", `${url}/submit`, otherToken, { answers })).statusCode, 409);
  assert.equal((await call("GET", `${url}/result`, otherToken)).json().answers.length, answers.length);
});

test("conta: edição não altera tipo e senha exige a atual", async () => {
  assert.equal((await call("PATCH", "/me", token, { accountTypeId: 1 })).statusCode, 422);
  assert.equal((await call("PATCH", "/me", token, { email: emails[1] })).statusCode, 409);
  assert.equal((await call("PATCH", "/me", token, { name: "Novo Nome" })).json().account.name, "Novo Nome");
  assert.equal((await call("POST", "/me/password", token, { currentPassword: "errada", newPassword: "novaSenha1" })).statusCode, 401);
  assert.equal((await call("POST", "/me/password", token, { currentPassword: password, newPassword: "novaSenha1" })).statusCode, 200);
  assert.equal((await call("GET", "/me/certificates", token)).json().certificates.length, 0);
});
