import type { Metadata } from "next";
import Link from "next/link";
import { Outfit } from "next/font/google";
import { notFound } from "next/navigation";
import { cache } from "react";
import { FiArrowRight, FiAward, FiBookOpen, FiClock, FiLayers, FiPlay } from "react-icons/fi";
import { CourseHero } from "@/components/CourseHero";
import { RichText, splitVideo } from "@/components/RichText";
import { api, load } from "@/lib/api";
import { LOGO_URL, MAIN_SITE, ORGANIZATION_LD, SOCIAL } from "@/lib/brand";
import { slugify, tones, type ArtName } from "@/lib/hotsite";
import "../hotsite.css";

const font = Outfit({ subsets: ["latin"], display: "swap" });
// Cores dos armários da ilustração, uma por passo.
const STEP_COLORS = ["#7a52c4", "#d4709a", "#dd7c33", "#3f8c92", "#5468dc", "#4f8a63"];

// Textos de venda e créditos da descrição antiga que não entram no hotsite.
const HIDDEN = /^(apenas|veja mais|investimento|promoção|para pagar|instruções|- |\* |o tempo para liberação|expediente|conteúdo:|revisão:|câmera:|apresentação:|edição:|direção:|realização:|curadoria:|apoio:|atenção:|termo de uso|acesse as aulas abertas)|R\$/i;

type Course = {
  id: number;
  title: string;
  description: string;
  workload: string;
  imageId: number | null;
  color: string | null;
  price: number | null;
  hotsite: { summary: string | null; ctaLabel: string | null; art: ArtName | null; imageName: string | null; imageFlip: boolean; logoName: string | null; showCertificate: boolean } | null;
  modules: { id: number; title: string; lessons: { id: number; title: string }[] }[];
};
type Props = { params: Promise<{ slug: string }> };

const getCourse = cache(async (slug: string) => {
  const { courses } = await load<{ courses: { id: number; title: string }[] }>("/courses");
  const found = courses.find((c) => String(c.id) === slug || slugify(c.title) === slug);
  if (!found) notFound();
  const result = await api<{ course: Course }>(`/courses/${found.id}/public`);
  if (!result.ok) {
    if (result.status === 404) notFound();
    throw new Error(result.error);
  }
  const { course } = result.data;
  const { video, text } = splitVideo(course.description);
  // Tira blocos vazios do editor antigo e o preço e o link escritos na descrição para o site antigo.
  const about = text.replace(/<(p|li)\b[^>]*>(?:(?!<\/\1>)[\s\S])*<\/\1>/gi, (block) => {
    const content = block.replace(/<[^>]+>/g, "").replace(/&nbsp;|\u00a0/g, " ").trim();
    return !content || HIDDEN.test(content) ? "" : block;
  }).replace(/<div[^>]*>\s*<\/div>/gi, "");
  const plain = about.replace(/<[^>]+>/g, " ").replace(/&nbsp;| /g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  const summary = course.hotsite?.summary ?? (plain.length > 180 ? `${plain.slice(0, 180).replace(/\s\S*$/, "")}…` : plain);
  return { course, video, about: plain ? about : "", summary };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { course, summary } = await getCourse((await params).slug);
  return {
    title: `${course.title} | EAD Móveis de Valor`,
    description: summary,
    openGraph: { title: course.title, description: summary, type: "website", locale: "pt_BR" },
  };
}

export default async function HotsitePage({ params }: Props) {
  const { course, video, about, summary } = await getCourse((await params).slug);
  const theme = tones(course.color);
  const hotsite = course.hotsite;
  const cta = hotsite?.ctaLabel ?? "Fazer matrícula";
  const modules = course.modules.filter((m) => m.lessons.length > 0);
  const lessons = modules.reduce((sum, m) => sum + m.lessons.length, 0);
  // Em domínio próprio, matrícula, login e termo ficam no domínio do EAD.
  const ead = (process.env.EAD_URL ?? "").replace(/\/$/, "");
  const signup = `${ead}/cadastro?curso=${course.id}`;
  // Curso oferecido pela Móveis de Valor: liga o hotsite ao site principal no Google.
  const courseLd = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: course.title,
    description: summary,
    provider: { "@type": "Organization", name: ORGANIZATION_LD.name, url: MAIN_SITE, sameAs: ORGANIZATION_LD.sameAs },
  };
  const style = { "--hs-dark": theme.dark, "--hs-mid": theme.mid, "--hs-light": theme.light, "--hs-accent": theme.accent } as React.CSSProperties;

  return (
    <div className={`hs ${font.className}`} style={style}>
      <section className="hs-hero" id="topo">
        <header className="hs-nav">
          {hotsite?.logoName ? (
            // eslint-disable-next-line @next/next/no-img-element
            <a href="#topo" className="hs-course-logo"><img src={`/hotsite-img/${course.id}/logo?v=${hotsite.logoName}`} alt={course.title} /></a>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <a href="#topo" className="hs-logo"><img src={LOGO_URL} alt="Móveis de Valor" /><span>EAD</span></a>
          )}
          <nav aria-label="Seções">
            {(about || video) && <a href="#sobre">Sobre</a>}
            <a href="#conteudo">Conteúdo</a>
            <a href="#matricula">Matrícula</a>
          </nav>
          <Link href={`${ead}/login`} className="hs-login">Já sou aluno</Link>
        </header>
        <div className="hs-hero-body">
          <div className="hs-copy">
            <h1>{course.title}</h1>
            <p>{summary}</p>
            {course.price !== null && course.price > 0 && (
              <p className="hs-price">{course.price.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</p>
            )}
            <div className="hs-actions">
              <Link href={signup} className="hs-button">{cta} <FiArrowRight size={18} /></Link>
              {video && <a href="#sobre" className="hs-ghost"><FiPlay size={17} /> Conhecer o curso</a>}
            </div>
          </div>
          <div className="hs-art">
            <CourseHero course={course} />
          </div>
        </div>
        <ul className="hs-facts">
          <li><FiLayers aria-hidden="true" /><span><strong>{modules.length}</strong> {modules.length === 1 ? "módulo" : "módulos"}</span></li>
          <li><FiBookOpen aria-hidden="true" /><span><strong>{lessons}</strong> aulas online</span></li>
          {(hotsite?.showCertificate ?? true) && <li><FiAward aria-hidden="true" /><span><strong>Certificado</strong> de conclusão</span></li>}
          {course.workload && <li><FiClock aria-hidden="true" /><span><strong>{course.workload}</strong></span></li>}
        </ul>
      </section>

      {(about || video) && (
        <section className={`hs-about${about && video ? "" : " is-single"}`} id="sobre">
          {video && <div className="hs-video"><div className="video" dangerouslySetInnerHTML={{ __html: video }} /></div>}
          {about && <div className="hs-text"><h2>Sobre o curso</h2><RichText html={about} /></div>}
        </section>
      )}

      <section className="hs-content" id="conteudo">
        <div className="hs-content-head">
          <h2>O que você vai aprender</h2>
          <p>{lessons} aulas para assistir quando quiser.</p>
        </div>
        <ol className={`hs-steps${modules.length === 1 ? " is-one" : ""}`}>
          {modules.map((m, i) => (
            <li key={m.id} style={{ "--step": STEP_COLORS[i % STEP_COLORS.length] } as React.CSSProperties}>
              <div className="hs-step-head">
                <span className="hs-step-number">{i + 1}</span>
                <h3>{m.title.replace(/^m[óo]dulo\s*\d+\s*[-–:]\s*/i, "")}</h3>
              </div>
              <ul>{m.lessons.map((l) => <li key={l.id}>{l.title.replace(/:\s*$/, "")}</li>)}</ul>
            </li>
          ))}
        </ol>
      </section>

      <section className="hs-final" id="matricula">
        <h2>{course.title}</h2>
        <p>Cadastre-se, aguarde a liberação e assista às aulas quando quiser.</p>
        <Link href={signup} className="hs-button">{cta} <FiArrowRight size={18} /></Link>
      </section>
      <Link href={signup} className="hs-button hs-sticky">{cta} <FiArrowRight size={18} /></Link>
      <footer className="hs-footer">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {hotsite?.logoName ? <a href={MAIN_SITE} className="hs-logo"><img src={LOGO_URL} alt="Móveis de Valor" /><span>EAD</span></a> : <span>EAD Móveis de Valor</span>}
        <span>Um curso da <a href={MAIN_SITE}>Móveis de Valor</a></span>
        <a href="mailto:curso@moveisdevalor.com.br">curso@moveisdevalor.com.br</a>
        <Link href={`${ead}/termo`}>Termo de uso</Link>
        <nav className="hs-social" aria-label="Redes sociais">
          {SOCIAL.map((s) => <a key={s.url} href={s.url} target="_blank" rel="noopener">{s.label}</a>)}
        </nav>
      </footer>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(courseLd) }} />
    </div>
  );
}
