import type { CSSProperties, ReactNode } from "react";
import { CourseHero, courseLogo, type BrandedCourse } from "@/components/CourseHero";
import { LOGO_URL } from "@/lib/brand";
import { SiteFooter } from "./SiteFooter";
import { tones } from "@/lib/hotsite";

type Props = {
  title: string;
  subtitle: string;
  heroTitle?: string;
  heroText?: string;
  wide?: boolean;
  /** Curso escolhido no hotsite: aplica a cor, a logo e a imagem dele. */
  course?: BrandedCourse | null;
  children: ReactNode;
};

/** Layout das telas públicas, no mesmo padrão do login do painel admin: apresentação à esquerda e formulário à direita. */
export function AuthShell({
  title,
  subtitle,
  heroTitle = "Aprenda no seu ritmo",
  heroText = "Assista às aulas, faça as avaliações e conquiste seu certificado.",
  wide,
  course,
  children,
}: Props) {
  const theme = course && tones(course.color);
  const logo = course && courseLogo(course);
  const style = theme ? ({ "--hs-dark": theme.dark, "--hs-mid": theme.mid, "--hs-light": theme.light } as CSSProperties) : undefined;

  return (
    <main className={`signin${wide ? " is-wide" : ""}${course ? " has-course" : ""}`} style={style}>
      <section className="signin-hero">
        <h2>{heroTitle}</h2>
        <p>{heroText}</p>
        {course && <div className="signin-course-art" aria-hidden="true"><CourseHero course={course} /></div>}
      </section>

      <section className="signin-panel">
        <div className="signin-form">
          <div className="signin-logo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logo ?? LOGO_URL} alt={logo ? course!.title : "Móveis de Valor"} />
            {!logo && <span className="brand-tag">EAD</span>}
          </div>
          <h1>{title}</h1>
          <p className="signin-sub">{subtitle}</p>
          {children}
        </div>
        <SiteFooter />
      </section>
    </main>
  );
}
