import { createHash, randomBytes } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { db } from "../db";
import { env } from "../env";
import { sendMail } from "../mail";
import { hashPassword, isLegacyHash, verifyPassword } from "../password";
import { formatPhone } from "../phone";

const STUDENT_TYPE = 3;
const RESET_TTL_MS = 60 * 60 * 1000;

const optional = z.string().trim().max(200).optional();

const signupSchema = z.object({
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9 ]+$/, "Contém caracteres inválidos.").max(60),
  email: z.string().trim().toLowerCase().email().max(160),
  password: z.string().min(6).max(72),
  name: z.string().trim().min(1).max(120),
  address: z.string().trim().min(1).max(200),
  district: z.string().trim().min(1).max(200),
  city: z.string().trim().min(1).max(50),
  cep: z.string().trim().min(1).max(12),
  referralSource: z.string().trim().min(1).max(200),
  courseId: z.number().int().positive(),
  sex: z.number().int().min(1).max(2).optional(),
  cpf: z.string().trim().max(16).optional(),
  phone: z.string().trim().max(19).optional().transform((v) => v && formatPhone(v)),
  cell: z.string().trim().max(16).optional().transform((v) => v && formatPhone(v)),
  addressNumber: z.string().trim().max(10).optional(),
  complement: optional,
  stateId: z.string().length(2).optional(),
  store: optional,
});

const loginSchema = z.object({
  login: z.string().trim().min(1).max(160),
  password: z.string().min(1).max(200),
});

const forgotSchema = z.object({ email: z.string().trim().toLowerCase().email() });
const resetSchema = z.object({ token: z.string().length(64), password: z.string().min(6).max(72) });

const impersonateSchema = z.object({ ticket: z.string().min(1).max(2000) });
// jti dos tickets já trocados (processo único; o ticket vale 60s).
const usedTickets = new Map<string, number>();

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

const publicAccount = { id: true, name: true, email: true, username: true, accountTypeId: true, imageId: true, coordinator: true } as const;

export async function authRoutes(app: FastifyInstance) {
  const strict = { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } };

  app.post("/auth/signup", strict, async (req, reply) => {
    const { courseId, ...data } = signupSchema.parse(req.body);

    const conflict = await db.account.findFirst({
      where: { OR: [{ email: data.email }, { username: data.username }] },
      select: { email: true },
    });
    if (conflict) {
      const field = conflict.email === data.email ? "email" : "username";
      return reply.code(409).send({ error: "Já está em uso.", field });
    }

    const course = await db.course.findFirst({ where: { id: courseId, active: true }, select: { id: true } });
    if (!course) return reply.code(422).send({ error: "Curso inválido.", field: "courseId" });

    const { password, ...fields } = data;
    const account = await db.account.create({
      data: {
        ...fields,
        passwordHash: await hashPassword(password),
        accountTypeId: STUDENT_TYPE,
        enrollmentRequests: { create: { courseId } },
      },
      select: publicAccount,
    });
    return reply.code(201).send({ account });
  });

  app.post("/auth/login", strict, async (req, reply) => {
    const { login, password } = loginSchema.parse(req.body);

    // Usernames antigos podem se repetir: nesse caso, só o e-mail identifica a conta.
    const found = await db.account.findMany({
      where: { active: true, ...(login.includes("@") ? { email: login.toLowerCase() } : { username: login }) },
      select: { ...publicAccount, passwordHash: true },
      take: 2,
    });
    if (found.length > 1) return reply.code(409).send({ error: "Entre com o seu e-mail." });

    const account = found[0];
    if (!account || !(await verifyPassword(password, account.passwordHash))) {
      return reply.code(401).send({ error: "Dados de login incorretos." });
    }

    await db.account.update({
      where: { id: account.id },
      data: {
        lastLoginAt: new Date(),
        ...(isLegacyHash(account.passwordHash) ? { passwordHash: await hashPassword(password) } : {}),
      },
    });

    const { passwordHash: _omit, ...user } = account;
    const token = app.jwt.sign({ sub: String(user.id), type: user.accountTypeId }, { expiresIn: "12h" });
    return { token, account: user };
  });

  app.post("/auth/impersonate", strict, async (req, reply) => {
    const { ticket } = impersonateSchema.parse(req.body);
    let claims: { sub: string; imp?: number; purpose?: string; jti?: string; exp?: number };
    try {
      claims = app.jwt.verify(ticket);
    } catch {
      return reply.code(401).send({ error: "Link inválido ou expirado." });
    }
    const now = Date.now();
    for (const [jti, exp] of usedTickets) if (exp < now) usedTickets.delete(jti);
    if (claims.purpose !== "impersonate" || !claims.imp || !claims.jti || usedTickets.has(claims.jti)) {
      return reply.code(401).send({ error: "Link inválido ou expirado." });
    }
    usedTickets.set(claims.jti, (claims.exp ?? 0) * 1000);

    const [account, admin] = await Promise.all([
      db.account.findFirst({ where: { id: Number(claims.sub), active: true }, select: publicAccount }),
      db.account.findFirst({ where: { id: claims.imp, active: true, accountTypeId: 1 }, select: { id: true } }),
    ]);
    if (!account || !admin) return reply.code(401).send({ error: "Link inválido ou expirado." });

    const token = app.jwt.sign({ sub: String(account.id), type: account.accountTypeId, imp: admin.id }, { expiresIn: "1h" });
    return { token, account };
  });

  app.get("/auth/me", { preHandler: app.authenticate }, async (req, reply) => {
    const [account, admin] = await Promise.all([
      db.account.findFirst({ where: { id: Number(req.user.sub), active: true }, select: publicAccount }),
      req.user.imp ? db.account.findFirst({ where: { id: req.user.imp, active: true, accountTypeId: 1 }, select: { name: true } }) : null,
    ]);
    if (!account || (req.user.imp && !admin)) return reply.code(401).send({ error: "Sessão inválida." });
    return { account, impersonatedBy: admin?.name ?? null };
  });

  app.post("/auth/forgot-password", strict, async (req) => {
    const { email } = forgotSchema.parse(req.body);
    const account = await db.account.findFirst({ where: { email, active: true }, select: { id: true } });

    if (account) {
      const token = randomBytes(32).toString("hex");
      await db.passwordReset.create({
        data: { accountId: account.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + RESET_TTL_MS) },
      });
      const link = `${env.SITE_URL}/redefinir-senha?token=${token}`;
      const sent = await sendMail(email, "Redefinir senha - EAD Móveis de Valor", `Para redefinir sua senha, acesse: ${link}\n\nO link vale por 1 hora.`);
      if (!sent) req.log.error("E-mail de recuperação não enviado: SMTP não configurado");
    }

    // Mesma resposta sempre, para não revelar quais e-mails existem.
    return { message: "Se o e-mail estiver cadastrado, enviaremos as instruções." };
  });

  app.post("/auth/reset-password", strict, async (req, reply) => {
    const { token, password } = resetSchema.parse(req.body);
    const passwordHash = await hashPassword(password);

    const used = await db.$transaction(async (tx) => {
      const reset = await tx.passwordReset.findFirst({
        where: { tokenHash: sha256(token), usedAt: null, expiresAt: { gt: new Date() } },
      });
      if (!reset) return false;

      const claim = await tx.passwordReset.updateMany({ where: { id: reset.id, usedAt: null }, data: { usedAt: new Date() } });
      if (claim.count !== 1) return false;

      await tx.account.update({ where: { id: reset.accountId }, data: { passwordHash } });
      return true;
    });

    if (!used) return reply.code(400).send({ error: "Link inválido ou expirado." });
    return { message: "Senha alterada com sucesso." };
  });
}
