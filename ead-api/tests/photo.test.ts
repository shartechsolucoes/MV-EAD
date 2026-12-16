// Foto do perfil: roda contra o banco novo, grava numa pasta temporária e apaga tudo ao final.
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";

type App = Awaited<ReturnType<typeof import("../src/app").buildApp>>;
type Db = typeof import("../src/db").db;
let imagesDir: string;
let db: Db;

const stamp = Date.now();
const email = `foto${stamp}@example.com`;
const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32, 1)]);
const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(32, 2)]);
let app: App;
let token: string;
let accountId: number;
let adminId: number;
let adminToken: string;
const imageIds: number[] = [];

const send = (method: "PUT" | "DELETE", body?: Buffer, type = "image/png") =>
  app.inject({ method, url: "/me/photo", payload: body, headers: { authorization: `Bearer ${token}`, ...(body ? { "content-type": type } : {}) } });

before(async () => {
  // Antes de carregar a API: o dotenv não sobrescreve variável já definida.
  imagesDir = await mkdtemp(path.join(tmpdir(), "ead-fotos-"));
  process.env.IMAGES_DIR = imagesDir;
  db = (await import("../src/db")).db;
  app = await (await import("../src/app")).buildApp(false);
  const account = await db.account.create({ data: { username: `foto${stamp}`, email, name: "Foto", accountTypeId: 3, passwordHash: "x" } });
  accountId = account.id;
  adminId = (await db.account.create({ data: { username: `fotoadm${stamp}`, email: `adm${email}`, name: "Adm", accountTypeId: 1, passwordHash: "x" } })).id;
  adminToken = app.jwt.sign({ sub: String(adminId), type: 1 }, { expiresIn: "5m" });
  token = app.jwt.sign({ sub: String(account.id), type: 3 }, { expiresIn: "5m" });
});

after(async () => {
  await db.account.deleteMany({ where: { id: { in: [accountId, adminId] } } });
  await db.image.deleteMany({ where: { id: { in: imageIds } } });
  await app.close();
  await db.$disconnect();
  await rm(imagesDir, { recursive: true, force: true });
});

test("envia, troca e remove a foto do perfil", async () => {
  // Conteúdo que não é imagem é recusado, mesmo dizendo ser PNG.
  assert.equal((await send("PUT", Buffer.from("<script>alert(1)</script>"))).statusCode, 422);
  assert.equal((await send("PUT", Buffer.alloc(2 * 1024 * 1024 + 1, 1))).statusCode, 413);

  const first = await send("PUT", png);
  assert.equal(first.statusCode, 200);
  const firstId = first.json().imageId;
  imageIds.push(firstId);
  assert.deepEqual(await readFile(path.join(imagesDir, String(firstId), "foto.png")), png);
  assert.equal((await app.inject({ method: "GET", url: `/images/${firstId}` })).headers["content-type"], "image/png");

  const second = await send("PUT", jpg, "image/jpeg");
  const secondId = second.json().imageId;
  imageIds.push(secondId);
  assert.equal((await app.inject({ method: "GET", url: "/auth/me", headers: { authorization: `Bearer ${token}` } })).json().account.imageId, secondId);
  // A foto anterior sai do ar.
  assert.equal((await app.inject({ method: "GET", url: `/images/${firstId}` })).statusCode, 404);

  assert.equal((await send("DELETE")).statusCode, 200);
  const me = await app.inject({ method: "GET", url: "/me", headers: { authorization: `Bearer ${token}` } });
  assert.equal(me.json().account.imageId, null);
  assert.equal((await app.inject({ method: "GET", url: `/images/${secondId}` })).statusCode, 404);
});

test("painel troca e remove a foto de uma conta", async () => {
  const url = `/admin/accounts/${accountId}/photo`;
  const put = (tk: string, to = url) => app.inject({ method: "PUT", url: to, payload: png, headers: { authorization: `Bearer ${tk}`, "content-type": "image/png" } });
  const del = (tk: string) => app.inject({ method: "DELETE", url, headers: { authorization: `Bearer ${tk}` } });
  assert.equal((await put(token)).statusCode, 403);
  assert.equal((await del(token)).statusCode, 403);
  assert.equal((await put(adminToken, "/admin/accounts/999999999/photo")).statusCode, 404);
  const res = await put(adminToken);
  assert.equal(res.statusCode, 200);
  imageIds.push(res.json().imageId);
  const student = async () => (await app.inject({ method: "GET", url: `/admin/students/${accountId}`, headers: { authorization: `Bearer ${adminToken}` } })).json().student;
  assert.equal((await student()).imageId, res.json().imageId);
  assert.equal((await del(adminToken)).statusCode, 200);
  assert.equal((await student()).imageId, null);
});
