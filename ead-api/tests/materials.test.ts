// Roda contra o banco novo e remove os dados e arquivos de teste ao final.
import assert from "node:assert/strict";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { buildApp } from "../src/app";
import { db } from "../src/db";
import { env } from "../src/env";
import { hashPassword } from "../src/password";

const stamp = Date.now();
const password = "segredo123";
let app: Awaited<ReturnType<typeof buildApp>>;
let dir: string;
let adminToken: string;
let studentToken: string;
let accountIds: number[] = [];
let courseId: number;
let lockedLessonId: number;
let openLessonId: number;

const call = (method: "GET" | "POST" | "PATCH" | "DELETE", url: string, tk?: string, payload?: object) =>
  app.inject({ method, url, payload, headers: tk ? { authorization: `Bearer ${tk}` } : {} });
const upload = (tk: string, name: string, data = Buffer.from("%PDF-teste"), extra = "") =>
  app.inject({
    method: "POST",
    url: `/admin/courses/${courseId}/materials?name=${encodeURIComponent(name)}&title=Apostila${extra}`,
    payload: data,
    headers: { authorization: `Bearer ${tk}`, "content-type": "application/octet-stream" },
  });

before(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "ead-materials-"));
  env.IMAGES_DIR = dir;
  app = await buildApp(false);
  const passwordHash = await hashPassword(password);
  const make = (name: string, accountTypeId: number) =>
    db.account.create({ data: { username: `${name}${stamp}`, email: `${name}${stamp}@example.com`, name, accountTypeId, passwordHash } });
  const admin = await make("matadm", 1);
  const student = await make("matalu", 3);
  accountIds = [admin.id, student.id];
  const login = async (name: string) => (await call("POST", "/auth/login", undefined, { login: `${name}${stamp}@example.com`, password })).json().token;
  adminToken = await login("matadm");
  studentToken = await login("matalu");

  courseId = (await db.course.create({ data: { title: `Mat ${stamp}`, description: "", type: 0, average: 0, price: 0, workload: "", active: true } })).id;
  const lesson = async (availableFrom: Date | null) => {
    const m = await db.module.create({ data: { courseId, title: availableFrom ? "B" : "A", description: "", average: 0, availableFrom } });
    return (await db.lesson.create({ data: { moduleId: m.id, title: "Aula", description: "", average: 0, sortOrder: 0 } })).id;
  };
  openLessonId = await lesson(null);
  lockedLessonId = await lesson(new Date(Date.now() + 86_400_000));
});

after(async () => {
  await db.material.deleteMany({ where: { courseId } });
  await db.lastLesson.deleteMany({ where: { courseId } });
  await db.enrollment.deleteMany({ where: { courseId } });
  await db.lesson.deleteMany({ where: { module: { courseId } } });
  await db.module.deleteMany({ where: { courseId } });
  await db.course.deleteMany({ where: { id: courseId } });
  await db.account.deleteMany({ where: { id: { in: accountIds } } });
  await app.close();
  await db.$disconnect();
  await rm(dir, { recursive: true, force: true });
});

test("envio: só admin, formato e aula do curso", async () => {
  assert.equal((await upload(studentToken, "a.pdf")).statusCode, 403);
  assert.equal((await upload(adminToken, "a.html")).statusCode, 422);
  assert.equal((await upload(adminToken, "a.pdf", Buffer.alloc(0))).statusCode >= 400, true);
  assert.equal((await upload(adminToken, "a.pdf", undefined, "&lessonId=999999999")).statusCode, 422);
  assert.equal((await upload(adminToken, "grande.zip", Buffer.alloc(50 * 1024 * 1024 + 1))).statusCode, 413);
  // O arquivo passa de 1 MB, o limite padrão do Fastify.
  const ok = await upload(adminToken, "../../Apostila ção.PDF", Buffer.alloc(3 * 1024 * 1024, 1));
  assert.equal(ok.statusCode, 201);
  assert.equal(ok.json().material.originalName, "Apostila ção.PDF");
  assert.equal((await readdir(path.join(dir, "materials", String(courseId)))).length, 1);
});

test("aluno só baixa com acesso e com a aula aberta", async () => {
  const general = (await call("GET", `/admin/courses/${courseId}/materials`, adminToken)).json().materials[0];
  const locked = (await upload(adminToken, "fechada.docx", undefined, `&lessonId=${lockedLessonId}`)).json().material;
  const open = (await upload(adminToken, "aberta.docx", undefined, `&lessonId=${openLessonId}`)).json().material;
  const get = (id: number, tk?: string) => call("GET", `/materials/${id}/file`, tk);
  const list = () => call("GET", `/courses/${courseId}/materials`, studentToken);

  assert.equal((await get(general.id)).statusCode, 401);
  assert.equal((await get(general.id, studentToken)).statusCode, 403);
  assert.equal((await list()).statusCode, 403);
  assert.equal((await call("GET", `/admin/courses/${courseId}/materials`, studentToken)).statusCode, 403);
  assert.equal((await call("GET", `/admin/materials/${general.id}/file`, studentToken)).statusCode, 403);

  await db.enrollment.create({ data: { accountId: accountIds[1], courseId } });
  assert.deepEqual((await list()).json().materials.map((m: { id: number }) => m.id).sort(), [general.id, open.id].sort());
  const pdf = await get(general.id, studentToken);
  assert.equal(pdf.statusCode, 200);
  assert.equal(pdf.headers["content-type"], "application/pdf");
  assert.match(String(pdf.headers["content-disposition"]), /^inline; filename\*=UTF-8''Apostila%20/);
  assert.equal(pdf.rawPayload.length, 3 * 1024 * 1024);
  assert.match(String((await get(open.id, studentToken)).headers["content-disposition"]), /^attachment/);
  assert.equal((await get(locked.id, studentToken)).statusCode, 403);

  assert.equal((await call("PATCH", `/admin/materials/${general.id}`, adminToken, { active: false, title: "Novo" })).json().material.title, "Novo");
  assert.equal((await get(general.id, studentToken)).statusCode, 404);
  assert.equal((await call("GET", `/admin/materials/${general.id}/file`, adminToken)).statusCode, 200);

  await db.enrollment.updateMany({ where: { courseId }, data: { active: false } });
  assert.equal((await get(open.id, studentToken)).statusCode, 403);

  assert.equal((await call("DELETE", `/admin/materials/${open.id}`, studentToken)).statusCode, 403);
  assert.equal((await call("DELETE", `/admin/materials/${open.id}`, adminToken)).statusCode, 200);
  assert.equal((await readdir(path.join(dir, "materials", String(courseId)))).length, 2);
});
