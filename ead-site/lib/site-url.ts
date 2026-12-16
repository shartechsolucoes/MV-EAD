import { headers } from "next/headers";

/** Endereço público do EAD (EAD_URL); sem ele, usa o host da requisição. */
export async function siteUrl() {
  const fixed = process.env.EAD_URL?.replace(/\/$/, "");
  if (fixed) return fixed;
  const h = await headers();
  const proto = h.get("x-forwarded-proto") ?? "http";
  return `${proto}://${h.get("x-forwarded-host") ?? h.get("host")}`;
}

/** Link "Adicionar ao perfil" do LinkedIn, já preenchido com o certificado. */
export function linkedinAddUrl(c: { course: string; code: string; issuedAt: string | null; url: string }) {
  const p = new URLSearchParams({ startTask: "CERTIFICATION_NAME", name: c.course, organizationName: "Móveis de Valor", certUrl: c.url, certId: c.code });
  if (c.issuedAt) {
    const d = new Date(c.issuedAt);
    p.set("issueYear", String(d.getUTCFullYear()));
    p.set("issueMonth", String(d.getUTCMonth() + 1));
  }
  return `https://www.linkedin.com/profile/add?${p}`;
}
