import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@prisma/client";
import { env } from "./env";

const url = env.DATABASE_URL_NEW.replace(/^mysql:/, "mariadb:");

export const db = new PrismaClient({ adapter: new PrismaMariaDb(url) });
