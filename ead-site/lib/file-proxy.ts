import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { API_URL, TOKEN_COOKIE } from "@/lib/api";

const HEADERS = ["content-type", "content-length", "content-disposition", "x-content-type-options"];

/** Repassa um arquivo da API com a sessão do aluno; quem confere o acesso é a API. */
export async function proxyFile(path: (id: number) => string, rawId: string, messages: { missing: string; denied: string }) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id < 1) return new Response(messages.missing, { status: 404 });
  const token = (await cookies()).get(TOKEN_COOKIE)?.value;
  if (!token) redirect("/login");
  const res = await fetch(`${API_URL}${path(id)}`, { cache: "no-store", headers: { authorization: `Bearer ${token}` } });
  if (res.status === 401) redirect("/login");
  if (!res.ok) return new Response(res.status === 403 ? messages.denied : messages.missing, { status: res.status });
  const headers = new Headers({ "cache-control": "private, no-store" });
  for (const h of HEADERS) {
    const value = res.headers.get(h);
    if (value) headers.set(h, value);
  }
  return new Response(res.body, { headers });
}
