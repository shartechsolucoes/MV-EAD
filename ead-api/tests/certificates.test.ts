// Roda contra o banco novo e remove os dados e arquivos de teste ao final.
import assert from "node:assert/strict";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { crc32, deflateSync } from "node:zlib";
import { buildApp } from "../src/app";
import { db } from "../src/db";
import { env } from "../src/env";
import { hashPassword } from "../src/password";

const stamp = Date.now();
const password = "segredo123";
let app: Awaited<ReturnType<typeof buildApp>>;
let dir: string;
let adminToken: string;
let tokens: string[] = [];
let accountIds: number[] = [];
let courseId: number;

const call = (method: "GET" | "POST" | "PUT" | "DELETE", url: string, tk?: string, payload?: object) =>
  app.inject({ method, url, payload, headers: tk ? { authorization: `Bearer ${tk}` } : {} });

function png(idat = deflateSync(Buffer.from([0, 255, 0, 0, 128]))) {
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0]);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", head), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0))]);
}

const body = { enabled: true, title: "Certificado", intro: "Certificamos que", body: "concluiu o curso {curso}. ".repeat(19).trim(), color: "#2f8050", sign1Name: "Ana", sign1Role: "Diretora", sign2Name: "", sign2Role: null };
const pages = (pdf: Buffer) => (pdf.toString("latin1").match(/\/Type \/Page\b(?!s)/g) ?? []).length;

before(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "ead-cert-"));
  env.IMAGES_DIR = dir;
  app = await buildApp(false);
  const passwordHash = await hashPassword(password);
  for (const [name, accountTypeId] of [["certadm", 1], ["certalu", 3], ["certoutro", 3]] as const) {
    const account = await db.account.create({ data: { username: `${name}${stamp}`, email: `${name}${stamp}@example.com`, name: `João ${name} ${"da Conceição ".repeat(6)}`, accountTypeId, passwordHash } });
    accountIds.push(account.id);
    tokens.push((await call("POST", "/auth/login", undefined, { login: `${name}${stamp}@example.com`, password })).json().token);
  }
  adminToken = tokens[0];
  courseId = (await db.course.create({ data: { title: `Cert ${stamp}`, description: "", type: 0, average: 0, price: 0, workload: "20 horas", active: true } })).id;
});

after(async () => {
  await db.certificate.deleteMany({ where: { courseId } });
  await db.course.deleteMany({ where: { id: courseId } });
  await db.account.deleteMany({ where: { id: { in: accountIds } } });
  await app.close();
  await db.$disconnect();
  await rm(dir, { recursive: true, force: true });
});

test("modelo e imagens só para admin", async () => {
  const url = `/admin/courses/${courseId}/certificate`;
  for (const [method, path] of [["GET", ""], ["PUT", ""], ["POST", "/preview"], ["DELETE", "/logo"]] as const) {
    assert.equal((await call(method, url + path, tokens[1], method === "GET" ? undefined : body)).statusCode, 403, method);
  }
  assert.equal((await call("GET", url, adminToken)).json().template.enabled, false);
  assert.equal((await call("PUT", url, adminToken, { ...body, color: "red" })).statusCode, 422);
  assert.equal((await call("PUT", "/admin/courses/999999999/certificate", adminToken, body)).statusCode, 404);

  const send = (kind: string, payload: Buffer) => app.inject({ method: "PUT", url: `${url}/${kind}`, payload, headers: { authorization: `Bearer ${adminToken}`, "content-type": "image/png" } });
  assert.equal((await send("logo", png(Buffer.from("corrompido")))).statusCode, 422);
  assert.equal((await send("logo", Buffer.from("<svg/>"))).statusCode, 422);
  assert.equal((await send("outro", png())).statusCode, 422);
  for (const kind of ["logo", "sign1", "background", "background"]) assert.equal((await send(kind, png())).statusCode, 200, kind);
  assert.equal((await readdir(path.join(dir, "certificates", String(courseId)))).length, 3);
  assert.equal((await call("GET", url, adminToken)).json().template.enabled, false, "enviar imagem não libera o download");

  const preview = await call("POST", `${url}/preview`, adminToken, body);
  assert.equal(preview.headers["content-type"], "application/pdf");
  assert.equal(preview.rawPayload.toString("latin1", 0, 5), "%PDF-");
  assert.equal(pages(preview.rawPayload), 1);
  assert.equal((await call("DELETE", `${url}/background`, adminToken)).statusCode, 200);
  assert.equal((await readdir(path.join(dir, "certificates", String(courseId)))).length, 2);
});

test("aluno baixa só o próprio, emitido e com o modelo liberado", async () => {
  const pdf = (tk?: string) => call("GET", `/me/certificates/${courseId}/pdf`, tk);
  const mark = (issued: boolean) => call("PUT", "/admin/certificates", adminToken, { accountId: accountIds[1], courseId, issued });
  const mine = async () => (await call("GET", "/me/certificates", tokens[1])).json().certificates[0];
  assert.equal((await pdf()).statusCode, 401);
  assert.equal((await pdf(tokens[1])).statusCode, 404);

  const first = (await mark(true)).json().certificate.issuedAt;
  assert.ok(first);
  assert.equal((await mark(true)).json().certificate.issuedAt, first, "marcar de novo não muda a data");
  assert.equal((await mine()).available, false);
  assert.equal((await pdf(tokens[1])).statusCode, 404, "modelo ainda não liberado");

  assert.equal((await call("PUT", `/admin/courses/${courseId}/certificate`, adminToken, body)).statusCode, 200);
  assert.equal((await mine()).available, true);
  const ok = await pdf(tokens[1]);
  assert.equal(ok.statusCode, 200);
  assert.equal(pages(ok.rawPayload), 1, "nome e texto longos cabem em uma página");
  assert.equal((await pdf(tokens[2])).statusCode, 404);

  // Verificação pública pelo código, sem login.
  const code = (await mine()).code as string;
  const check = (c: string) => call("GET", `/certificates/${c}`);
  const pub = await check(code);
  assert.equal(pub.statusCode, 200);
  assert.equal(pub.json().course, `Cert ${stamp}`);
  assert.deepEqual(Object.keys(pub.json()).sort(), ["course", "issuedAt", "student", "workload"], "não expõe e-mail nem ids");
  const [a, c] = code.split("-");
  const other = `${accountIds[2].toString(36)}-${c}-${code.split("-")[2]}`;
  assert.equal((await check(other)).statusCode, 404, "trocar o aluno invalida a assinatura");
  assert.equal((await check(`${a}-${c}-xxxxxxxxxxxx`)).statusCode, 404);
  assert.equal((await check("lixo")).statusCode, 404);

  assert.equal((await mark(false)).json().certificate.issuedAt, null);
  assert.equal((await pdf(tokens[1])).statusCode, 404);
  assert.equal((await check(code)).statusCode, 404, "desmarcado some da verificação");
});
