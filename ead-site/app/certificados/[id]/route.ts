import { proxyFile } from "@/lib/file-proxy";

// O id é o do curso.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return proxyFile((id) => `/me/certificates/${id}/pdf`, (await params).id, {
    missing: "Certificado não disponível.",
    denied: "Você não tem acesso a este certificado.",
  });
}
