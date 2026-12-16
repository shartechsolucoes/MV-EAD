// Roda contra o banco novo e remove os dados de teste ao final.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { buildApp } from "../src/app";
import { db } from "../src/db";
import { hashPassword } from "../src/password";

const stamp = Date.now();
const password = "segredo123";
let app: Awaited<ReturnType<typeof buildApp>>;
const ids: number[] = [];
const tokens: Record<"admin" | "student" | "other", string> = { admin: "", student: "", other: "" };

const call = (method: "GET" | "POST" | "PATCH", url: string, tk?: string, payload?: object) =>
  app.inject({ method, url, payload, headers: tk ? { authorization: `Bearer ${tk}` } : {} });

before(async () => {
  app = await buildApp(false);
  const passwordHash = await hashPassword(password);
  for (const [key, type] of [["admin", 1], ["student", 3], ["other", 3]] as const) {
    const email = `msg${key}${stamp}@example.com`;
    const account = await db.account.create({ data: { username: `msg${key}${stamp}`, email, name: key, accountTypeId: type, passwordHash } });
    ids.push(account.id);
    tokens[key] = (await call("POST", "/auth/login", undefined, { login: email, password })).json().token;
  }
});

after(async () => {
  await db.conversation.deleteMany({ where: { accountId: { in: ids } } });
  await db.account.deleteMany({ where: { id: { in: ids } } });
  await app.close();
  await db.$disconnect();
});

test("aluno abre conversa, equipe responde e encerra", async () => {
  const { student, other, admin } = tokens;

  assert.equal((await call("POST", "/me/conversations", student, { subject: "", body: "x" })).statusCode, 422);
  assert.equal((await call("POST", "/me/conversations", student, { subject: "Dúvida", body: "x", courseId: 999999999 })).statusCode, 422);

  const created = await call("POST", "/me/conversations", student, { subject: "Dúvida", body: "Como faço a prova?" });
  assert.equal(created.statusCode, 201);
  const id = created.json().id;

  // Outro aluno não vê nem responde; aluno não usa as rotas da equipe.
  assert.equal((await call("GET", `/me/conversations/${id}`, other)).statusCode, 404);
  assert.equal((await call("POST", `/me/conversations/${id}/messages`, other, { body: "oi" })).statusCode, 404);
  assert.equal((await call("GET", "/admin/conversations", student)).statusCode, 403);

  const list = (await call("GET", "/admin/conversations", admin)).json();
  assert.ok(list.conversations.find((c: { id: number; unread: boolean }) => c.id === id)?.unread, "nova para a equipe");

  const thread = (await call("GET", `/admin/conversations/${id}`, admin)).json().conversation;
  assert.equal(thread.messages.length, 1);
  assert.equal(thread.unread, false, "abrir marca como lida");

  assert.equal((await call("POST", `/admin/conversations/${id}/messages`, admin, { body: "Pela tela da aula." })).statusCode, 201);
  assert.equal((await call("GET", "/me/conversations/unread", student)).json().unread, 1);

  const mine = (await call("GET", `/me/conversations/${id}`, student)).json().conversation;
  assert.equal(mine.messages.length, 2);
  assert.equal(mine.messages[1].fromStaff, true);
  assert.equal((await call("GET", "/me/conversations/unread", student)).json().unread, 0);

  assert.equal((await call("PATCH", `/admin/conversations/${id}`, admin, { status: "CLOSED" })).json().status, "CLOSED");
  assert.equal((await call("POST", `/me/conversations/${id}/messages`, student, { body: "Mais uma dúvida" })).statusCode, 201);
  const reopened = (await call("GET", `/admin/conversations/${id}`, admin)).json().conversation;
  assert.equal(reopened.status, "OPEN", "resposta do aluno reabre");
  assert.equal(reopened.messages.length, 3);
});
