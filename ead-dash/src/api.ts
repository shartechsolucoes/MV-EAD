export const API_URL = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:3300";
const TOKEN_KEY = "ead_admin_token";

export const getToken = () => sessionStorage.getItem(TOKEN_KEY);
export const setToken = (token: string) => sessionStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => sessionStorage.removeItem(TOKEN_KEY);

export async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { "content-type": body instanceof File ? body.type : "application/json" } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : body instanceof File ? body : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (res.status === 401 && token) {
    clearToken();
    location.assign("/login");
  }
  if (!res.ok) {
    const issue = json.issues?.[0];
    throw new Error(issue ? `${issue.field}: ${issue.message}` : (json.error ?? "Erro inesperado."));
  }
  return json as T;
}

/** Envio com andamento: o fetch não informa quanto já subiu. */
export function uploadFile(path: string, file: File, onProgress: (percent: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const token = getToken();
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_URL}${path}`);
    xhr.setRequestHeader("content-type", "application/octet-stream");
    if (token) xhr.setRequestHeader("authorization", `Bearer ${token}`);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100)); };
    xhr.onerror = () => reject(new Error("Falha na conexão. Tente de novo."));
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      if (xhr.status === 401 && token) {
        clearToken();
        location.assign("/login");
      }
      let message = xhr.status === 413 ? "O arquivo é grande demais." : "Erro inesperado.";
      try {
        if (xhr.status !== 413) message = JSON.parse(xhr.responseText).error ?? message;
      } catch { /* resposta sem JSON */ }
      reject(new Error(message));
    };
    // Sem o tipo do arquivo: a API recebe tudo como octet-stream.
    xhr.send(file.slice());
  });
}
