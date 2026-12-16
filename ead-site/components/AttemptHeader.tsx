import Link from "next/link";
import { FiArrowLeft } from "react-icons/fi";

export type AttemptLesson = { id: number; title: string; module: { title: string; course: { id: number; title: string } } };

/** Cabeçalho da avaliação e do resultado: voltar para a aula e de qual aula é. */
export function AttemptHeader({ lesson, title, sub }: { lesson: AttemptLesson; title: string; sub?: React.ReactNode }) {
  return (
    <header className="attempt-head">
      <Link href={`/aulas/${lesson.id}`} className="back-link"><FiArrowLeft size={15} /> Voltar para a aula</Link>
      <p className="crumbs">
        <Link href={`/cursos/${lesson.module.course.id}`}>{lesson.module.course.title}</Link> <span>›</span> {lesson.module.title}
      </p>
      <h1>{title}</h1>
      <p className="attempt-lesson">Aula: <strong>{lesson.title}</strong></p>
      {sub && <p className="muted">{sub}</p>}
    </header>
  );
}
