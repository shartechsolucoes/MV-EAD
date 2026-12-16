import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { FiAward, FiCheckCircle, FiLinkedin } from "react-icons/fi";
import { SiteFooter } from "@/components/SiteFooter";
import { API_URL } from "@/lib/api-url";
import { LOGO_URL, MAIN_SITE } from "@/lib/brand";
import { siteUrl } from "@/lib/site-url";

type Certificate = { student: string; course: string; workload: string | null; issuedAt: string | null };
type Props = { params: Promise<{ codigo: string }> };

const fetchCertificate = cache(async (code: string) => {
  const res = await fetch(`${API_URL}/certificates/${encodeURIComponent(code)}`, { cache: "no-store" });
  if (res.status === 404 || res.status === 400) return null;
  if (!res.ok) throw new Error("Não foi possível verificar o certificado agora.");
  return (await res.json()) as Certificate;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await fetchCertificate((await params).codigo);
  const title = c ? `Certificado: ${c.course} | EAD Móveis de Valor` : "Certificado não encontrado | EAD Móveis de Valor";
  const description = c ? `${c.student} concluiu o curso ${c.course} no EAD Móveis de Valor.` : undefined;
  // Fora do Google para não expor o nome do aluno em buscas; os links da página continuam valendo.
  return { title, description, robots: { index: false, follow: true }, openGraph: { title, description, images: [LOGO_URL], siteName: "EAD Móveis de Valor" } };
}

export default async function CertificatePage({ params }: Props) {
  const { codigo } = await params;
  const c = await fetchCertificate(codigo);
  if (!c) notFound();
  const url = `${await siteUrl()}/certificado/${codigo}`;
  const date = c.issuedAt && new Date(c.issuedAt).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="cert-public">
      <header className="cert-public-top">
        <a href={MAIN_SITE}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="brand-logo" src={LOGO_URL} alt="Móveis de Valor" />
        </a>
        <span className="brand-tag">EAD</span>
      </header>
      <main className="cert-public-card">
        <span className="cert-public-badge"><FiCheckCircle size={16} aria-hidden="true" /> Certificado verificado</span>
        <FiAward className="cert-public-icon" size={40} aria-hidden="true" />
        <p className="muted">Certificamos que</p>
        <h1>{c.student}</h1>
        <p>concluiu o curso</p>
        <h2>{c.course}</h2>
        <p className="muted">{[c.workload && `Carga horária: ${c.workload}`, date && `Emitido em ${date}`].filter(Boolean).join(" · ")}</p>
        <p className="cert-public-code">Código: {codigo}</p>
        <div className="cert-public-actions">
          <a className="button" href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`} target="_blank" rel="noopener">
            <FiLinkedin size={15} aria-hidden="true" /> Compartilhar no LinkedIn
          </a>
          <a className="button ghost" href="/cadastro">Estude no EAD</a>
        </div>
        <p className="muted cert-public-about">
          Curso oferecido pela <a href={MAIN_SITE}>Móveis de Valor</a>, referência em informação para a indústria moveleira.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
