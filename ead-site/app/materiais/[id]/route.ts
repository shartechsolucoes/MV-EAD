import { proxyFile } from "@/lib/file-proxy";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return proxyFile((id) => `/materials/${id}/file`, (await params).id, {
    missing: "Material não encontrado.",
    denied: "Você não tem acesso a este material.",
  });
}
