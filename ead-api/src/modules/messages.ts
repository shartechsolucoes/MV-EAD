import { Prisma } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { db } from "../db";
import { requireAdmin } from "./admin";

const idParam = z.object({ id: z.coerce.number().int().positive() });
const body = z.string().trim().min(1).max(4000);
const createSchema = z.object({
  subject: z.string().trim().min(1).max(150),
  courseId: z.number().int().positive().nullable().optional(),
  body,
});
const replySchema = z.object({ body });
const adminListQuery = z.object({
  status: z.enum(["OPEN", "CLOSED", "ALL"]).default("OPEN"),
  accountId: z.coerce.number().int().positive().optional(),
  page: z.coerce.number().int().min(1).default(1),
});
const statusSchema = z.object({ status: z.enum(["OPEN", "CLOSED"]) });
const PAGE_SIZE = 30;

type ReadState = { lastMessageAt: Date; lastFromStaff: boolean; studentReadAt: Date | null; staffReadAt: Date | null };
const unreadForStudent = (c: ReadState) => c.lastFromStaff && (!c.studentReadAt || c.studentReadAt < c.lastMessageAt);
const unreadForStaff = (c: ReadState) => !c.lastFromStaff && (!c.staffReadAt || c.staffReadAt < c.lastMessageAt);
const readState = { lastMessageAt: true, lastFromStaff: true, studentReadAt: true, staffReadAt: true } as const;

const listSelect = {
  id: true,
  subject: true,
  status: true,
  createdAt: true,
  ...readState,
  course: { select: { id: true, title: true } },
} satisfies Prisma.ConversationSelect;

const threadSelect = {
  ...listSelect,
  account: { select: { id: true, name: true, email: true } },
  messages: {
    orderBy: { createdAt: "asc" },
    select: { id: true, body: true, fromStaff: true, createdAt: true, author: { select: { name: true } } },
  },
} satisfies Prisma.ConversationSelect;

function summary<T extends ReadState>(c: T, unread: (c: ReadState) => boolean) {
  const { studentReadAt, staffReadAt, ...rest } = c;
  void studentReadAt;
  void staffReadAt;
  return { ...rest, unread: unread(c) };
}

// Aluno: só as próprias conversas, sempre a partir da sessão.
export async function messageRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);

  app.get("/me/conversations", async (req) => {
    const rows = await db.conversation.findMany({
      where: { accountId: Number(req.user.sub) },
      orderBy: { lastMessageAt: "desc" },
      select: listSelect,
    });
    const conversations = rows.map((c) => summary(c, unreadForStudent));
    return { conversations, unread: conversations.filter((c) => c.unread).length };
  });

  app.get("/me/conversations/unread", async (req) => {
    const rows = await db.conversation.findMany({ where: { accountId: Number(req.user.sub), lastFromStaff: true }, select: readState });
    return { unread: rows.filter(unreadForStudent).length };
  });

  app.post("/me/conversations", async (req, reply) => {
    const accountId = Number(req.user.sub);
    const data = createSchema.parse(req.body);
    if (data.courseId && !(await db.course.findFirst({ where: { id: data.courseId, active: true }, select: { id: true } }))) {
      return reply.code(422).send({ error: "Curso inválido." });
    }
    const now = new Date();
    const conversation = await db.conversation.create({
      data: {
        accountId,
        courseId: data.courseId ?? null,
        subject: data.subject,
        lastMessageAt: now,
        studentReadAt: now,
        messages: { create: { authorId: accountId, fromStaff: false, body: data.body, createdAt: now } },
      },
      select: { id: true },
    });
    return reply.code(201).send(conversation);
  });

  app.get("/me/conversations/:id", async (req, reply) => {
    const { id } = idParam.parse(req.params);
    const found = await db.conversation.findFirst({ where: { id, accountId: Number(req.user.sub) }, select: { id: true } });
    if (!found) return reply.code(404).send({ error: "Conversa não encontrada." });
    const { account, ...conversation } = await db.conversation.update({
      where: { id },
      data: { studentReadAt: new Date() },
      select: threadSelect,
    });
    void account;
    return { conversation: summary(conversation, unreadForStudent) };
  });

  // Responder reabre a conversa, se a equipe tiver encerrado.
  app.post("/me/conversations/:id/messages", async (req, reply) => {
    const { id } = idParam.parse(req.params);
    const accountId = Number(req.user.sub);
    const { body: text } = replySchema.parse(req.body);
    const found = await db.conversation.findFirst({ where: { id, accountId }, select: { id: true } });
    if (!found) return reply.code(404).send({ error: "Conversa não encontrada." });
    const now = new Date();
    await db.conversation.update({
      where: { id },
      data: {
        status: "OPEN",
        lastMessageAt: now,
        lastFromStaff: false,
        studentReadAt: now,
        messages: { create: { authorId: accountId, fromStaff: false, body: text, createdAt: now } },
      },
    });
    return reply.code(201).send({ ok: true });
  });

  // Equipe
  await app.register(async (admin) => {
    admin.addHook("preHandler", requireAdmin);

    admin.get("/admin/conversations", async (req) => {
      const { status, accountId, page } = adminListQuery.parse(req.query);
      // Conversas cuja conta não existe mais (sobras de reimportação) ficam de fora.
      const accounts = (await db.account.findMany({ select: { id: true } })).map((a) => a.id);
      const where: Prisma.ConversationWhereInput = {
        ...(status !== "ALL" && { status }),
        accountId: accountId ?? { in: accounts },
      };
      const [rows, total, pending] = await Promise.all([
        db.conversation.findMany({
          where,
          orderBy: { lastMessageAt: "desc" },
          skip: (page - 1) * PAGE_SIZE,
          take: PAGE_SIZE,
          select: { ...listSelect, account: { select: { id: true, name: true, email: true } } },
        }),
        db.conversation.count({ where }),
        db.conversation.findMany({ where: { status: "OPEN", lastFromStaff: false, accountId: { in: accounts } }, select: readState }),
      ]);
      return {
        conversations: rows.map((c) => summary(c, unreadForStaff)),
        total,
        pageSize: PAGE_SIZE,
        unread: pending.filter(unreadForStaff).length,
      };
    });

    admin.get("/admin/conversations/:id", async (req, reply) => {
      const { id } = idParam.parse(req.params);
      if (!(await db.conversation.findUnique({ where: { id }, select: { id: true } }))) {
        return reply.code(404).send({ error: "Conversa não encontrada." });
      }
      const conversation = await db.conversation.update({ where: { id }, data: { staffReadAt: new Date() }, select: threadSelect });
      return { conversation: summary(conversation, unreadForStaff) };
    });

    admin.post("/admin/conversations/:id/messages", async (req, reply) => {
      const { id } = idParam.parse(req.params);
      const { body: text } = replySchema.parse(req.body);
      if (!(await db.conversation.findUnique({ where: { id }, select: { id: true } }))) {
        return reply.code(404).send({ error: "Conversa não encontrada." });
      }
      const now = new Date();
      await db.conversation.update({
        where: { id },
        data: {
          lastMessageAt: now,
          lastFromStaff: true,
          staffReadAt: now,
          messages: { create: { authorId: Number(req.user.sub), fromStaff: true, body: text, createdAt: now } },
        },
      });
      return reply.code(201).send({ ok: true });
    });

    admin.patch("/admin/conversations/:id", async (req, reply) => {
      const { id } = idParam.parse(req.params);
      const { status } = statusSchema.parse(req.body);
      const updated = await db.conversation.updateMany({ where: { id }, data: { status } });
      if (!updated.count) return reply.code(404).send({ error: "Conversa não encontrada." });
      return { status };
    });
  });
}
