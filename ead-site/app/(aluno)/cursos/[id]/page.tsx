import Link from "next/link";
import { notFound } from "next/navigation";
import { FiAward, FiPlay, FiUsers } from "react-icons/fi";
import { CourseNotice } from "@/components/CourseNotice";
import { CourseModules, type ProgressModule } from "@/components/CourseModules";
import { MaterialList, type Material } from "@/components/MaterialList";
import { RichText } from "@/components/RichText";
import { requestEnrollment } from "@/lib/actions";
import { api, load } from "@/lib/api";

const COURSE_WITH_INFO = 8;
const COURSE_INFO_PAGE = 7;

type CourseData = {
  course: {
    id: number;
    title: string;
    description: string;
    message: string | null;
    modules: { id: number; title: string; lessons: { id: number; title: string }[] }[];
  };
  access: boolean;
  requestStatus: "PENDING" | "APPROVED" | null;
};
type Progress = { progress: number; completedLessons: number; totalLessons: number; belowAverage: number; resumeLessonId: number | null; started: boolean; modules: ProgressModule[] };

export default async function CoursePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await api<CourseData>(`/courses/${Number(id)}`);
  if (!result.ok && result.status === 404) notFound();
  const { course, access, requestStatus } = await load<CourseData>(`/courses/${Number(id)}`);

  if (!access) {
    const lockedModules: ProgressModule[] = course.modules.map((m) => ({
      id: m.id,
      title: m.title,
      requiredAverage: 0,
      average: null,
      locked: true,
      lock: { type: "course" },
      lessons: m.lessons.map((l) => ({ ...l, hasAssessment: false, bestGrade: null, completed: false, locked: true })),
    }));
    return (
      <div className="lesson-layout modules-left">
        <div className="lesson-main">
          <h1>{course.title}</h1>
          {requestStatus ? (
            <p className="alert alert-success">Aguardando liberação. As liberações acontecem em dias úteis.</p>
          ) : (
            <form action={requestEnrollment}>
              <input type="hidden" name="courseId" value={course.id} />
              <button className="button">Solicitar acesso ao curso</button>
            </form>
          )}
          <RichText html={course.description} />
        </div>
        <CourseModules modules={lockedModules} />
      </div>
    );
  }

  const progress = await load<Progress>(`/courses/${course.id}/progress`);
  const { certificates } = await load<{ certificates: { available: boolean; course: { id: number } }[] }>("/me/certificates");
  const certificate = certificates.some((c) => c.course.id === course.id && c.available);
  const { materials } = await load<{ materials: Material[] }>(`/courses/${course.id}/materials`);
  const courseMaterials = materials.filter((m) => m.lessonId === null);
  // Coordenador: atalho para acompanhar a equipe neste curso. Quem não é coordenador recebe 403 e não vê nada.
  const team = await api<{ courses: { id: number; students: number }[] }>("/me/team");
  const teamCourse = team.ok ? team.data.courses.find((c) => c.id === course.id) : undefined;
  const info = course.id === COURSE_WITH_INFO ? await load<{ page: { title: string; content: string | null } }>(`/pages/${COURSE_INFO_PAGE}`) : null;
  const open = progress.modules.flatMap((m) => m.lessons).filter((l) => !l.locked);
  const next = open.find((l) => l.id === progress.resumeLessonId) ?? open.find((l) => !l.completed) ?? open[0];

  return (
    <>
      <div className="lesson-layout modules-left">
        <div className="lesson-main">
          <p className="crumbs"><Link href="/cursos">Meus cursos</Link> <span>›</span> {course.title}</p>
          <h1>{course.title}</h1>
          <CourseNotice html={course.message} />
          <div className="card">
            <div className="progress-head">
              <strong>Seu progresso</strong>
              <span className="muted">{progress.completedLessons} de {progress.totalLessons} aulas ({progress.progress}%){progress.belowAverage > 0 && ` · ${progress.belowAverage} com prova abaixo da média`}</span>
            </div>
            <div className="progress"><div style={{ width: `${progress.progress}%` }} /></div>
            {next && <Link className="button progress-action" href={`/aulas/${next.id}`}><FiPlay size={15} /> {progress.started ? "Continuar" : "Começar"}: {next.title}</Link>}
          </div>
          {teamCourse && (
            <Link className="material-row" href={`/cursos/${course.id}/equipe`}>
              <span className="square-tile-icon"><FiUsers size={18} /></span>
              <span className="material-row-text">Minha equipe<small>{teamCourse.students} aluno(s) da sua empresa neste curso</small></span>
              <span className="square-tile-download">Acompanhar</span>
            </Link>
          )}
          {certificate && (
            <a className="material-row" href={`/certificados/${course.id}`}>
              <span className="square-tile-icon"><FiAward size={18} /></span>
              <span className="material-row-text">Seu certificado está pronto<small>PDF</small></span>
              <span className="square-tile-download">Baixar certificado</span>
            </a>
          )}
          {courseMaterials.length > 0 && (
            <section className="course-materials">
              <h2>Material complementar</h2>
              <MaterialList materials={courseMaterials} />
            </section>
          )}
          {info && (
            <div className="card">
              <h2>{info.page.title}</h2>
              <RichText html={info.page.content} />
            </div>
          )}
          <RichText html={course.description} />
        </div>
        <CourseModules modules={progress.modules} />
      </div>
    </>
  );
}
