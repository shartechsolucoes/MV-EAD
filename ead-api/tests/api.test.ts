// Roda contra o banco novo e remove as contas de teste ao final.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { after, before, test } from "node:test";
import { buildApp } from "../src/app";
import { db } from "../src/db";

const stamp = Date.now();
const email = `teste${stamp}@example.com`;
const legacyEmail = `legado${stamp}@example.com`;
const legacyPassword = "senhaAntiga1";
let app: Awaited<ReturnType<typeof buildApp>>;
let courseId: number;
let lessonId: number;
let legacyId: number;

const post = (url: string, payload: object, token?: string) =>
  app.inject({ method: "POST", url, payload, headers: token ? { authorization: `Bearer ${token}` } : {} });
const get = (url: string, token?: string) =>
  app.inject({ method: "GET", url, headers: token ? { authorization: `Bearer ${token}` } : {} });

before(async () => {
  app = await buildApp(false);
  const lesson = await db.lesson.findFirstOrThrow({ where: { module: { active: true, course: { active: true } } }, select: { id: true, module: { select: { courseId: true } } } });
  lessonId = lesson.id;
  courseId = lesson.module.courseId;
  const legacy = await db.account.create({
    data: {
      username: `legado${stamp}`,
      email: legacyEmail,
      name: "Legado",
      accountTypeId: 3,
      passwordHash: createHash("md5").update(legacyPassword).digest("hex").split("").reverse().join(""),
    },
  });
  legacyId = legacy.id;
});

after(async () => {
  await db.lastLesson.deleteMany({ where: { account: { email: { in: [email, legacyEmail] } } } });
  await db.account.deleteMany({ where: { email: { in: [email, legacyEmail] } } }).catch(() => undefined);
  await db.enrollmentRequest.deleteMany({ where: { account: { email: { in: [email, legacyEmail] } } } });
  await db.account.deleteMany({ where: { email: { in: [email, legacyEmail] } } });
  await app.close();
  await db.$disconnect();
});

test("cadastro, login e acesso", async () => {
  const body = { username: `aluno${stamp}`, email, password: "segredo123", name: "Aluno", address: "Rua", district: "Centro", city: "SP", cep: "01000", referralSource: "S", courseId };

  assert.equal((await post("/auth/signup", { ...body, email: "invalido" })).statusCode, 422);
  assert.equal((await post("/auth/signup", body)).statusCode, 201);
  assert.equal((await post("/auth/signup", body)).statusCode, 409);

  assert.equal((await post("/auth/login", { login: email, password: "errada" })).statusCode, 401);
  const login = await post("/auth/login", { login: email, password: "segredo123" });
  assert.equal(login.statusCode, 200);
  const { token } = login.json();

  assert.equal((await get("/auth/me")).statusCode, 401);
  assert.equal((await get("/auth/me", token)).json().account.email, email);

  const course = (await get(`/courses/${courseId}`, token)).json();
  assert.equal(course.access, false);
  assert.equal(course.requestStatus, "PENDING");
  assert.equal((await get(`/lessons/${lessonId}`, token)).statusCode, 403);
});

test("hotsite: curso público sem conteúdo das aulas", async () => {
  const res = await get(`/courses/${courseId}/public`);
  assert.equal(res.statusCode, 200);
  const { course } = res.json();
  assert.ok(!("message" in course) && (course.price === null || course.hotsite.showPrice));
  for (const m of course.modules) for (const l of m.lessons) assert.deepEqual(Object.keys(l).sort(), ["id", "title"]);
  assert.equal((await get("/courses/999999999/public")).statusCode, 404);
});

test("aula liberada com matrícula ativa", async () => {
  const { token } = (await post("/auth/login", { login: legacyEmail, password: legacyPassword })).json();
  const enrollment = await db.enrollment.create({ data: { accountId: legacyId, courseId } });
  assert.equal((await get(`/courses/${courseId}/progress`, token)).json().started, false);
  assert.equal((await get(`/lessons/${lessonId}`, token)).statusCode, 200);

  // A aula aberta vira o ponto de "Continuar".
  const progress = (await get(`/courses/${courseId}/progress`, token)).json();
  assert.equal(progress.started, true);
  assert.equal(progress.resumeLessonId, lessonId);
  await db.enrollment.delete({ where: { id: enrollment.id } });
});

test("senha antiga migra para bcrypt", async () => {
  const stored = await db.account.findUniqueOrThrow({ where: { id: legacyId }, select: { passwordHash: true } });
  assert.ok(stored.passwordHash.startsWith("$2"));
  assert.equal((await post("/auth/login", { login: legacyEmail, password: legacyPassword })).statusCode, 200);
});

test("recuperação de senha com token de uso único", async () => {
  assert.equal((await post("/auth/forgot-password", { email: "naoexiste@example.com" })).statusCode, 200);
  assert.equal((await post("/auth/reset-password", { token: "x".repeat(64), password: "novaSenha1" })).statusCode, 400);

  const { createHash: hash } = await import("node:crypto");
  const token = "a".repeat(64);
  await db.passwordReset.create({ data: { accountId: legacyId, tokenHash: hash("sha256").update(token).digest("hex"), expiresAt: new Date(Date.now() + 60000) } });
  assert.equal((await post("/auth/reset-password", { token, password: "novaSenha1" })).statusCode, 200);
  assert.equal((await post("/auth/reset-password", { token, password: "outraSenha1" })).statusCode, 400);
  assert.equal((await post("/auth/login", { login: legacyEmail, password: "novaSenha1" })).statusCode, 200);
});
