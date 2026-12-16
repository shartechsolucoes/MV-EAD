import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { api, TOKEN_COOKIE } from "@/lib/api";
import { SECURE_COOKIE } from "@/lib/api-url";

// Link gerado pelo painel admin ("Entrar como aluno"): troca o ticket de 60s por uma sessão de 1h.
export async function GET(req: NextRequest) {
  const ticket = req.nextUrl.searchParams.get("ticket") ?? "";
  const result = await api<{ token: string }>("/auth/impersonate", { method: "POST", body: { ticket } });
  if (!result.ok) redirect("/login");

  (await cookies()).set(TOKEN_COOKIE, result.data.token, {
    httpOnly: true,
    secure: SECURE_COOKIE,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60,
  });
  redirect("/cursos");
}
