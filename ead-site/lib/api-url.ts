export const API_URL = process.env.API_URL ?? "http://127.0.0.1:3300";

// COOKIE_INSECURE=1 só para testar em HTTP na rede local; nunca no servidor.
export const SECURE_COOKIE = process.env.NODE_ENV === "production" && process.env.COOKIE_INSECURE !== "1";
