// Roda contra o banco novo e remove os dados de teste ao final.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { buildApp } from "../src/app";
import { db } from "../src/db";
import { hashPassword } from "../src/password";

const stamp = Date.now();
const password = "segredo123";
let app: Awaited<ReturnType<typeof buildApp>>;
let adminToken: string;
let studentToken: string;
let adminId: number;
let studentId: number;
let courseId: number;
let otherCourseId: number;
let newAccountId: number | undefined;

const call = (method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE", url: string, tk?: string, payload?: object) =>
  app.inject({ method, url, payload, headers: tk ? { authorization: `Bearer ${tk}` } : {} });

before(async () => {
  app = await buildApp(false);
  const passwordHash = await hashPassword(password);
  const make = (name: string, accountTypeId: number) =>
    db.account.create({ data: { username: `${name}${stamp}`, email: `${name}${stamp}@example.com`, name, accountTypeId, passwordHash } });
  adminId = (await make("admtest", 1)).id;
  studentId = (await make("alutest", 3)).id;
  adminToken = (await call("POST", "/auth/login", undefined, { login: `admtest${stamp}@example.com`, password })).json().token;
  studentToken = (await call("POST", "/auth/login", undefined, { login: `alutest${stamp}@example.com`, password })).json().token;
});

after(async () => {
  const ids = [courseId, otherCourseId].filter(Boolean);
  const where = { accountId: studentId };
  await db.lastLesson.deleteMany({ where });
  await db.certificate.deleteMany({ where });
  await db.attemptExtra.deleteMany({ where });
  await db.enrollment.deleteMany({ where });
  await db.enrollmentRequest.deleteMany({ where });
  await db.answer.deleteMany({ where: { question: { lesson: { module: { courseId: { in: ids } } } } } });
  await db.question.deleteMany({ where: { lesson: { module: { courseId: { in: ids } } } } });
  await db.lesson.deleteMany({ where: { module: { courseId: { in: ids } } } });
  await db.module.deleteMany({ where: { courseId: { in: ids } } });
  await db.course.deleteMany({ where: { id: { in: ids } } });
  await db.account.deleteMany({ where: { id: { in: [adminId, studentId, newAccountId ?? 0] } } });
  await app.close();
  await db.$disconnect();
});

test("aluno e anônimo não acessam o admin", async () => {
  for (const url of ["/admin/students", "/admin/courses", "/admin/reports/summary", "/admin/reports/students?courseId=1", "/admin/reports/course-grades?courseId=1", "/admin/enrollment-requests"]) {
    assert.equal((await call("GET", url)).statusCode, 401, url);
    assert.equal((await call("GET", url, studentToken)).statusCode, 403, url);
  }
  assert.equal((await call("POST", "/admin/courses", studentToken, { title: "x" })).statusCode, 403);
  assert.equal((await call("POST", "/admin/enrollments", studentToken, { accountId: studentId, courseId: 1 })).statusCode, 403);
});

test("conteúdo, matrícula, revogação e certificado", async () => {
  const course = await call("POST", "/admin/courses", adminToken, { title: `Curso ${stamp}`, average: 7 });
  assert.equal(course.statusCode, 201);
  courseId = course.json().id;
  otherCourseId = (await call("POST", "/admin/courses", adminToken, { title: `Outro ${stamp}` })).json().id;

  const patched = (await call("PATCH", `/admin/courses/${courseId}`, adminToken, { title: `Editado ${stamp}` })).json();
  assert.equal(patched.title, `Editado ${stamp}`);
  assert.equal(Number(patched.average), 7, "PATCH não pode voltar campos ao padrão");
  assert.equal((await call("PATCH", "/admin/courses/999999999", adminToken, { title: "x" })).statusCode, 404);
  assert.equal((await call("POST", "/admin/modules", adminToken, { courseId: 999999999, title: "x" })).statusCode, 422);

  const module = (await call("POST", "/admin/modules", adminToken, { courseId, title: "M" })).json();
  const lesson = (await call("POST", "/admin/lessons", adminToken, { moduleId: module.id, title: "A" })).json();
  const question = (await call("POST", "/admin/questions", adminToken, { lessonId: lesson.id, title: "P" })).json();
  assert.equal((await call("POST", "/admin/answers", adminToken, { questionId: question.id, title: "R", score: 1 })).statusCode, 201);
  assert.equal((await call("GET", `/admin/lessons/${lesson.id}/questions`, adminToken)).json().questions[0].answers[0].score, 1);

  const completed = async (id: number) => (await call("GET", "/admin/courses", adminToken)).json().courses.find((c: { id: number }) => c.id === id).completed;
  assert.equal(await completed(courseId), 0);
  assert.equal(await completed(otherCourseId), null, "curso sem avaliações");
  const tries = [0, 1].map(() => ({ accountId: studentId, lessonId: lesson.id, status: "COMPLETED" as const, grade: 5 }));
  await db.attempt.createMany({ data: tries });
  assert.equal(await completed(courseId), 1, "duas tentativas contam um aluno");
  await db.attempt.deleteMany({ where: { accountId: studentId, lessonId: lesson.id } });

  // Solicitações em dois cursos: liberar um não pode aprovar o outro.
  assert.equal((await call("POST", `/courses/${courseId}/enrollment-request`, studentToken)).statusCode, 201);
  assert.equal((await call("POST", `/courses/${otherCourseId}/enrollment-request`, studentToken)).statusCode, 201);

  const listed = async (id: number) =>
    (await call("GET", `/admin/reports/students?courseId=${id}`, adminToken)).json().rows.map((r: { accountId: number; status: string; certificate: boolean }) => [r.accountId, r.status, r.certificate]);
  assert.deepEqual(await listed(courseId), [[studentId, "PENDING", false]]);
  assert.equal((await call("GET", "/admin/reports/students?courseId=999999999", adminToken)).statusCode, 404);

  assert.equal((await call("POST", "/admin/enrollments", adminToken, { accountId: studentId, courseId })).statusCode, 201);
  assert.deepEqual(await listed(courseId), [[studentId, "ACTIVE", false]]);
  assert.deepEqual(await listed(otherCourseId), [[studentId, "PENDING", false]]);
  assert.equal((await call("GET", `/courses/${courseId}`, studentToken)).json().access, true, "acesso na primeira liberação");
  assert.equal((await call("GET", `/courses/${otherCourseId}`, studentToken)).json().requestStatus, "PENDING");
  assert.equal((await call("GET", `/lessons/${lesson.id}`, studentToken)).statusCode, 200);

  assert.equal((await call("DELETE", "/admin/enrollments", adminToken, { accountId: studentId, courseId })).statusCode, 200);
  assert.equal((await call("GET", `/lessons/${lesson.id}`, studentToken)).statusCode, 403);

  assert.equal((await call("PUT", "/admin/certificates", adminToken, { accountId: studentId, courseId, issued: true })).statusCode, 200);
  assert.deepEqual(await listed(courseId), [[studentId, "REVOKED", true]]);
  assert.equal((await call("GET", "/me/certificates", studentToken)).json().certificates.length, 1);

  const extra = { accountId: studentId, lessonId: lesson.id, extra: 2 };
  assert.equal((await call("PUT", "/admin/attempt-extras", studentToken, extra)).statusCode, 403);
  assert.equal((await call("PUT", "/admin/attempt-extras", adminToken, extra)).json().attemptExtra.extra, 2);
  assert.equal((await call("PUT", "/admin/attempt-extras", adminToken, { ...extra, extra: 0 })).json().attemptExtra.extra, 0);
});

test("hotsite: salvar, domínio único, preço e imagem só de admin", async () => {
  const mine = `/admin/courses/${courseId}/hotsite`;
  const domain = `hotsite${stamp}.example.com`;
  const body = { domain: `https://www.${domain}/x`, summary: "Resumo", ctaLabel: "", art: "esg", showPrice: false, showCertificate: false };
  assert.equal((await call("PUT", mine, studentToken, body)).statusCode, 403);
  assert.equal((await call("PUT", mine, adminToken, { ...body, domain: "sem ponto" })).statusCode, 422);
  assert.equal((await call("PUT", mine, adminToken, { ...body, art: "outra" })).statusCode, 422);
  assert.equal((await call("PUT", "/admin/courses/999999999/hotsite", adminToken, { ...body, domain: null })).statusCode, 404);

  const saved = (await call("PUT", mine, adminToken, body)).json().hotsite;
  assert.equal(saved.domain, domain);
  assert.equal(saved.ctaLabel, null);
  const other = await db.course.create({ data: { title: `Outro ${stamp}`, description: "", type: 0, average: 0, price: 0, workload: "", active: false } });
  try {
    assert.equal((await call("PUT", `/admin/courses/${other.id}/hotsite`, adminToken, body)).statusCode, 409);
  } finally {
    await db.course.delete({ where: { id: other.id } });
  }

  await db.course.update({ where: { id: courseId }, data: { active: true, price: 123 } });
  const pub = async () => (await call("GET", `/courses/${courseId}/public`)).json().course;
  assert.equal((await pub()).price, null);
  assert.ok((await call("GET", "/hotsites/domains")).json().domains.some((d: { domain: string; courseId: number }) => d.domain === domain && d.courseId === courseId));
  await call("PUT", mine, adminToken, { ...body, showPrice: true, imageFlip: true });
  assert.equal((await pub()).hotsite.imageFlip, true);
  assert.equal((await pub()).price, 123);

  const send = (tk: string, kind: string, payload: Buffer) => app.inject({ method: "PUT", url: `${mine}/${kind}`, payload, headers: { authorization: `Bearer ${tk}`, "content-type": "image/png" } });
  const png = (fill: number) => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(16, fill)]);
  assert.equal((await send(studentToken, "logo", png(1))).statusCode, 403);
  assert.equal((await send(adminToken, "logo", Buffer.from("<svg/>"))).statusCode, 422);
  assert.equal((await send(adminToken, "outra", png(1))).statusCode, 422);
  // Hero e logo são independentes.
  assert.equal((await send(adminToken, "image", png(1))).statusCode, 200);
  assert.equal((await send(adminToken, "logo", png(2))).statusCode, 200);
  const file = (kind: string) => call("GET", `/hotsites/${courseId}/${kind}`);
  assert.deepEqual((await file("image")).rawPayload, png(1));
  assert.deepEqual((await file("logo")).rawPayload, png(2));
  assert.equal((await call("DELETE", `${mine}/logo`, adminToken)).statusCode, 200);
  assert.equal((await file("logo")).statusCode, 404);
  assert.equal((await file("image")).statusCode, 200);
  assert.equal((await call("DELETE", `${mine}/image`, adminToken)).statusCode, 200);
  assert.equal((await file("image")).statusCode, 404);
});

test("cor do hotsite: salvar, recusar inválida e voltar ao padrão", async () => {
  const before = await db.course.findUniqueOrThrow({ where: { id: courseId }, select: { color: true, message: true } });
  const patch = (color: string | null) => call("PATCH", `/admin/courses/${courseId}`, adminToken, { color });
  try {
    assert.equal((await patch("vermelho")).statusCode, 422);
    assert.equal((await patch("#12ab34")).statusCode, 200);
    assert.equal((await call("GET", `/courses/${courseId}/public`)).json().course.color, "#12ab34");
    assert.equal((await patch(null)).statusCode, 200);
    const now = await db.course.findUniqueOrThrow({ where: { id: courseId }, select: { color: true, message: true } });
    assert.deepEqual(now, { color: null, message: before.message });
  } finally {
    await db.course.update({ where: { id: courseId }, data: before });
  }
});

test("módulo com data futura fica bloqueado", async () => {
  const module = await db.module.findFirstOrThrow({ where: { courseId }, select: { id: true } });
  const lesson = await db.lesson.findFirstOrThrow({ where: { moduleId: module.id }, select: { id: true } });
  await call("POST", "/admin/enrollments", adminToken, { accountId: studentId, courseId });
  const future = new Date(Date.now() + 86400000).toISOString();

  assert.equal((await call("PATCH", `/admin/modules/${module.id}`, adminToken, { availableFrom: future })).statusCode, 200);
  assert.equal((await call("GET", `/lessons/${lesson.id}`, studentToken)).statusCode, 403);
  const locked = (await call("GET", `/courses/${courseId}/progress`, studentToken)).json().modules[0];
  assert.equal(locked.lock.type, "date");
  assert.equal(locked.lessons[0].locked, true);

  await call("PATCH", `/admin/modules/${module.id}`, adminToken, { availableFrom: null });
  assert.equal((await call("GET", `/lessons/${lesson.id}`, studentToken)).statusCode, 200);
});

test("contas: criar, mudar tipo e senha", async () => {
  const types = (await call("GET", "/admin/account-types", adminToken)).json().types;
  assert.ok(types.some((t: { id: number }) => t.id === 1));
  assert.equal((await call("GET", "/admin/account-types", studentToken)).statusCode, 403);

  const body = { name: "Nova", email: `nova${stamp}@example.com`, accountTypeId: 3, password: "curta" };
  assert.equal((await call("POST", "/admin/accounts", adminToken, body)).statusCode, 422);
  const created = await call("POST", "/admin/accounts", adminToken, { ...body, password: "segredo456" });
  assert.equal(created.statusCode, 201);
  newAccountId = created.json().account.id;
  assert.equal(JSON.stringify(created.json()).includes("passwordHash"), false);
  assert.equal((await call("POST", "/admin/accounts", adminToken, { ...body, password: "segredo456" })).statusCode, 409);

  const access = `/admin/accounts/${newAccountId}/access`;
  assert.equal((await call("PATCH", access, adminToken, {})).statusCode, 422);
  assert.equal((await call("PATCH", `/admin/accounts/${adminId}/access`, adminToken, { accountTypeId: 3 })).statusCode, 422);
  assert.equal((await call("PATCH", access, adminToken, { accountTypeId: 1, password: "outra789" })).json().account.accountTypeId, 1);
  const login = await call("POST", "/auth/login", undefined, { login: body.email, password: "outra789" });
  assert.equal(login.statusCode, 200);

  const profile = { sex: 2, birthday: "1990-05-20", cpf: "1", phone: "2", cell: "3", address: "Rua", addressNumber: "9", district: "B", cep: "80000-000", complement: "C", city: "Curitiba", stateId: "PR", store: `Empresa ${stamp}`, referralSource: "S" };
  const patched = await call("PATCH", `/admin/students/${newAccountId}`, adminToken, { ...profile, username: `novo${stamp}`.toLowerCase() });
  assert.equal(patched.statusCode, 200);
  const got = patched.json().student;
  assert.deepEqual({ ...got, birthday: got.birthday.slice(0, 10) }, { ...got, ...profile });
  assert.equal((await call("PATCH", `/admin/students/${studentId}`, adminToken, { username: got.username })).statusCode, 409);
  assert.equal((await call("GET", `/admin/students?store=empresa%20${stamp}`, adminToken)).json().total, 1);
  assert.ok((await call("GET", "/admin/stores", adminToken)).json().stores.includes(profile.store));
  assert.ok((await call("GET", "/admin/states", adminToken)).json().states.length >= 27);
  for (const url of ["/admin/stores", "/admin/states"]) assert.equal((await call("GET", url, studentToken)).statusCode, 403);

  const admins = (await call("GET", `/admin/students?typeId=1&search=nova${stamp}`, adminToken)).json();
  assert.equal(admins.total, 1);
});

test("busca, edição, relatórios e perda de permissão", async () => {
  const list = (await call("GET", `/admin/students?search=alutest${stamp}`, adminToken)).json();
  assert.equal(list.total, 1);
  assert.equal(JSON.stringify(list).includes("passwordHash"), false);
  for (const sort of ["name", "email", "username", "cell", "type", "createdAt", "lastLoginAt", "active", "store"]) {
    for (const dir of ["asc", "desc"]) assert.equal((await call("GET", `/admin/students?sort=${sort}&dir=${dir}`, adminToken)).statusCode, 200, `${sort} ${dir}`);
  }
  const dates = (await call("GET", "/admin/students?sort=createdAt&dir=desc&pageSize=100", adminToken)).json().students.map((s: { createdAt: string }) => s.createdAt);
  assert.deepEqual(dates, [...dates].sort().reverse());
  const logins = (await call("GET", "/admin/students?sort=lastLoginAt&dir=asc&pageSize=1", adminToken)).json().students[0];
  assert.ok(logins.lastLoginAt, "vazios ficam no fim");
  assert.equal((await call("GET", "/admin/students?sort=passwordHash", adminToken)).statusCode, 422);
  assert.equal((await call("GET", `/admin/students/${studentId}`, adminToken)).statusCode, 200);
  assert.equal((await call("PATCH", `/admin/students/${studentId}`, adminToken, { accountTypeId: 1 })).statusCode, 422);
  assert.equal((await call("PATCH", `/admin/students/${adminId}`, adminToken, { active: false })).statusCode, 422);

  const realCourse = await db.attempt.findFirstOrThrow({ where: { status: "COMPLETED" }, select: { lesson: { select: { module: { select: { courseId: true } } } } } });
  const report = await call("GET", `/admin/reports/grades?courseId=${realCourse.lesson.module.courseId}`, adminToken);
  assert.equal(report.statusCode, 200);
  assert.ok(report.json().rows.length > 0);

  // Curso próprio: duas avaliações com média, uma feita duas vezes (vale a maior) e outra não feita.
  const course = await db.course.create({ data: { title: `Notas ${stamp}`, description: "", type: 0, average: 7, price: 0, workload: "", active: true } });
  try {
    const mod = await db.module.create({ data: { courseId: course.id, title: "M", description: "", average: 0 } });
    const lesson = async (title: string) => {
      const l = await db.lesson.create({ data: { moduleId: mod.id, title, description: "", average: 7, sortOrder: 0 } });
      await db.question.create({ data: { lessonId: l.id, title: "P", type: "O", sortOrder: 0 } });
      return l.id;
    };
    const first = await lesson("A");
    await lesson("B");
    for (const grade of [4, 8]) await db.attempt.create({ data: { accountId: studentId, lessonId: first, status: "COMPLETED", grade } });
    await call("PUT", "/admin/attempt-extras", adminToken, { accountId: studentId, lessonId: first, extra: 1 });
    const grades = (await call("GET", `/admin/reports/course-grades?courseId=${course.id}`, adminToken)).json();
    assert.equal(grades.lessons.length, 2);
    assert.equal(grades.students.length, 1);
    const [s] = grades.students;
    assert.deepEqual([s.accountId, s.active, s.done, s.average, s.doneAverage], [studentId, false, 1, 4, 8]);
    assert.deepEqual(s.grades, [{ lessonId: first, best: 8, attempts: 2 }]);
    assert.deepEqual(s.extras, [{ lessonId: first, extra: 1 }]);
    assert.equal((await call("GET", "/admin/reports/course-grades?courseId=999999999", adminToken)).statusCode, 404);
  } finally {
    const inCourse = { lesson: { module: { courseId: course.id } } };
    await db.attemptExtra.deleteMany({ where: inCourse });
    await db.attempt.deleteMany({ where: inCourse });
    await db.question.deleteMany({ where: inCourse });
    await db.lesson.deleteMany({ where: { module: { courseId: course.id } } });
    await db.module.deleteMany({ where: { courseId: course.id } });
    await db.course.delete({ where: { id: course.id } });
  }
  assert.equal((await call("GET", "/admin/reports/summary", adminToken)).statusCode, 200);

  await db.account.update({ where: { id: adminId }, data: { accountTypeId: 3 } });
  assert.equal((await call("GET", "/admin/students", adminToken)).statusCode, 403, "token antigo perde o acesso");
});

test("admin entra como aluno com ticket de uso único", async () => {
  await db.account.update({ where: { id: adminId }, data: { accountTypeId: 1 } });
  assert.equal((await call("POST", `/admin/students/${studentId}/impersonate`, studentToken)).statusCode, 403);
  assert.equal((await call("POST", `/admin/students/${adminId}/impersonate`, adminToken)).statusCode, 422);

  const res = await call("POST", `/admin/students/${studentId}/impersonate`, adminToken);
  assert.equal(res.statusCode, 200);
  const ticket = new URL(res.json().url).searchParams.get("ticket")!;

  // O ticket sozinho não vale como sessão.
  assert.equal((await call("GET", "/auth/me", ticket)).statusCode, 401);

  const exchange = await call("POST", "/auth/impersonate", undefined, { ticket });
  assert.equal(exchange.statusCode, 200);
  assert.equal((await call("POST", "/auth/impersonate", undefined, { ticket })).statusCode, 401);

  const me = (await call("GET", "/auth/me", exchange.json().token)).json();
  assert.equal(me.account.id, studentId);
  assert.equal(me.impersonatedBy, "admtest");
  assert.equal((await call("GET", "/admin/students", exchange.json().token)).statusCode, 403);
});

test("aviso do curso só para quem tem acesso e some quando vazio", async () => {
  await db.account.update({ where: { id: adminId }, data: { accountTypeId: 1 } });
  const patch = (message: string | null) => call("PATCH", `/admin/courses/${courseId}`, adminToken, { message });
  await db.enrollment.deleteMany({ where: { accountId: studentId, courseId } });

  assert.equal((await patch("<p>Prova dia 10</p>")).statusCode, 200);
  assert.equal((await call("GET", `/courses/${courseId}`, studentToken)).json().course.message, null, "sem matrícula não vê");

  const enrollment = await db.enrollment.create({ data: { accountId: studentId, courseId } });
  assert.equal((await call("GET", `/courses/${courseId}`, studentToken)).json().course.message, "<p>Prova dia 10</p>");

  await patch("<p>&nbsp;</p>");
  assert.equal((await db.course.findUniqueOrThrow({ where: { id: courseId } })).message, null);
  await db.enrollment.delete({ where: { id: enrollment.id } });
});
