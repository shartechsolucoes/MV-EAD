import Link from "next/link";
import { CoverImage } from "@/components/CoverImage";
import { FiArrowRight, FiBookOpen, FiCheckCircle, FiClock } from "react-icons/fi";

type Props = {
  course: { id: number; title: string; workload: string; imageId?: number | null };
  progress?: { progress: number; completedLessons: number; totalLessons: number; belowAverage?: number } | null;
  cta: string;
  href?: string;
};

// Curso sem foto fica com um degradê fixo, a partir do id.
const HUES = [232, 262, 200, 172, 18, 330, 145, 280];

export function CourseCard({ course, progress, cta, href }: Props) {
  const hue = HUES[course.id % HUES.length];
  const done = progress && progress.totalLessons > 0 && progress.progress === 100;

  return (
    <Link href={href ?? `/cursos/${course.id}`} className="course-card" style={{ "--hue": hue } as React.CSSProperties}>
      <div className="course-cover">
        {/* O ícone fica por baixo: aparece se o curso não tiver foto ou se ela não carregar. */}
        <span className="course-cover-icon"><FiBookOpen size={26} /></span>
        {course.imageId && <CoverImage src={`/img/${course.imageId}`} />}
        {done && <span className="course-badge"><FiCheckCircle size={13} /> Concluído</span>}
      </div>
      <div className="course-body">
        <h2>{course.title}</h2>
        {course.workload && (
          <span className="course-meta"><FiClock size={14} /> {course.workload}</span>
        )}
        {progress && progress.totalLessons > 0 && (
          <div className="course-progress">
            <div className="course-progress-top">
              <small>{progress.completedLessons} de {progress.totalLessons} aulas{progress.belowAverage ? ` · ${progress.belowAverage} abaixo da média` : ""}</small>
              <strong>{progress.progress}%</strong>
            </div>
            <div className="course-progress-bar"><span style={{ width: `${progress.progress}%` }} /></div>
          </div>
        )}
        <span className="course-cta">{cta} <FiArrowRight size={16} /></span>
      </div>
    </Link>
  );
}
