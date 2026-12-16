import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { API_URL } from "./api-url";

export const TOKEN_COOKIE = "ead_token";

export { API_URL };

export type ApiResult<T> = { ok: true; status: number; data: T } | { ok: false; status: number; error: string; field?: string };

export async function api<T>(path: string, init?: { method?: string; body?: unknown }): Promise<ApiResult<T>> {
  const token = (await cookies()).get(TOKEN_COOKIE)?.value;
  const res = await fetch(`${API_URL}${path}`, {
    method: init?.method ?? "GET",
    cache: "no-store",
    headers: {
      ...(init?.body !== undefined ? { "content-type": "application/json" } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (res.ok) return { ok: true, status: res.status, data: json as T };
  const issue = json.issues?.[0];
  return { ok: false, status: res.status, error: issue ? `${issue.field}: ${issue.message}` : (json.error ?? "Erro inesperado."), field: json.field ?? issue?.field };
}

// Para páginas: sessão vencida volta ao login; demais erros viram a tela de erro.
export async function load<T>(path: string): Promise<T> {
  const result = await api<T>(path);
  if (result.ok) return result.data;
  if (result.status === 401) redirect("/login");
  throw new Error(result.error);
}
