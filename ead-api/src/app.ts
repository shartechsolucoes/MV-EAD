import cors from "@fastify/cors";
import jwt from "@fastify/jwt";
import rateLimit from "@fastify/rate-limit";
import Fastify, { type FastifyReply, type FastifyRequest } from "fastify";
import { ZodError } from "zod";
import { env } from "./env";
import { accountRoutes, adminPhotoRoutes } from "./modules/account";
import { adminRoutes } from "./modules/admin";
import { assessmentRoutes } from "./modules/assessments";
import { authRoutes } from "./modules/auth";
import { adminCompanyRoutes, teamRoutes } from "./modules/companies";
import { certificateRoutes } from "./modules/certificates";
import { courseRoutes } from "./modules/courses";
import { hotsiteRoutes } from "./modules/hotsites";
import { courseImageRoutes, imageRoutes } from "./modules/images";
import { materialRoutes } from "./modules/materials";
import { messageRoutes } from "./modules/messages";
import { progressRoutes } from "./modules/progress";

declare module "fastify" {
  interface FastifyInstance {
    authenticate: (req: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

declare module "@fastify/jwt" {
  interface FastifyJWT {
    // imp: id do admin que entrou como o aluno. purpose: ticket de troca, não vale como sessão.
    payload: { sub: string; type: number; imp?: number; purpose?: "impersonate"; jti?: string };
    user: { sub: string; type: number; imp?: number; purpose?: "impersonate"; jti?: string };
  }
}

export async function buildApp(logger = true) {
  const app = Fastify({ logger, trustProxy: true });

  await app.register(cors, { origin: env.CORS_ORIGIN.split(","), methods: ["GET", "POST", "PUT", "PATCH", "DELETE"] });
  await app.register(rateLimit, { max: 300, timeWindow: "1 minute" });
  await app.register(jwt, { secret: env.JWT_SECRET });

  app.decorate("authenticate", async (req: FastifyRequest, reply: FastifyReply) => {
    try {
      await req.jwtVerify();
      if (req.user.purpose) throw new Error("ticket");
    } catch {
      await reply.code(401).send({ error: "Não autenticado." });
    }
  });

  app.setErrorHandler((error, req, reply) => {
    if (error instanceof ZodError) {
      return reply.code(422).send({ error: "Dados inválidos.", issues: error.issues.map((i) => ({ field: i.path.join("."), message: i.message })) });
    }
    const status = (error as { statusCode?: number }).statusCode;
    if (status && status < 500) return reply.code(status).send({ error: (error as Error).message });
    req.log.error(error);
    return reply.code(500).send({ error: "Erro interno." });
  });

  app.get("/health", async () => ({ ok: true }));

  await app.register(authRoutes);
  await app.register(courseRoutes);
  await app.register(imageRoutes);
  await app.register(courseImageRoutes);
  await app.register(hotsiteRoutes);
  await app.register(materialRoutes);
  await app.register(certificateRoutes);
  await app.register(assessmentRoutes);
  await app.register(progressRoutes);
  await app.register(accountRoutes);
  await app.register(adminPhotoRoutes);
  await app.register(adminRoutes);
  await app.register(messageRoutes);
  await app.register(adminCompanyRoutes);
  await app.register(teamRoutes);

  return app;
}
