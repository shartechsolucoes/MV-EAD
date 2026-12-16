import { proxyFile } from "@/lib/file-proxy";

// PDF do relatório da equipe; ?baixar=1 força o download em vez de abrir no visualizador.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const aluno = Number(new URL(req.url).searchParams.get("aluno"));
  const query = Number.isInteger(aluno) && aluno > 0 ? `?aluno=${aluno}` : "";
  const res = await proxyFile((id) => `/me/team/courses/${id}/pdf${query}`, (await params).id, {
    missing: "Relatório não disponível.",
    denied: "Você não tem acesso a esta equipe.",
  });
  if (res.ok && new URL(req.url).searchParams.has("baixar")) {
    res.headers.set("content-disposition", (res.headers.get("content-disposition") ?? "").replace(/^inline/, "attachment"));
  }
  return res;
}
