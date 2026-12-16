import Link from "next/link";
import { notFound } from "next/navigation";
import { FiAlertCircle, FiAward, FiClipboard } from "react-icons/fi";
import { CourseNotice } from "@/components/CourseNotice";
import { MATERIAL_SLOT_ID, MaterialViewer } from "@/components/MaterialViewer";
import { MaterialList, type Material } from "@/components/MaterialList";
import { CourseModules, type ProgressModule } from "@/components/CourseModules";
import { splitVideo } from "@/components/RichText";
import { startAttempt } from "@/lib/actions";
import { api, load } from "@/lib/api";

type Lesson = {
  id: number;
  title: string;
  description: string;
  materialUrl: string | null;
  module: { id: number; courseId: number; title: string; course: { title: string; message: string | null } };
};
type Assessment = {
  questions: number;
  attemptsUsed: number;
  maxAttempts: number;
  bestGrade: number | null;
  passingGrade: number;
  openAttemptId: number | null;
  canAttempt: boolean;
};

export default async function LessonPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const result = await api<{ lesson: Lesson }>(`/lessons/${id}`);
  if (!result.ok && (result.status === 404 || result.status === 403)) notFound();
  const { lesson } = await load<{ lesson: Lesson }>(`/lessons/${id}`);

  const [assessment, progress, { materials }] = await Promise.all([
    load<Assessment>(`/lessons/${id}/assessment`),
    load<{ progress: number; completedLessons: number; totalLessons: number; modules: ProgressModule[] }>(`/courses/${lesson.module.courseId}/progress`),
    load<{ materials: Material[] }>(`/courses/${lesson.module.courseId}/materials`),
  ]);
  const { video, text } = splitVideo(lesson.description);
  const hasAssessment = assessment.questions > 0;
  // Situação da nota em relação à mínima da aula (sem mínima, não marca nada).
  const gradeStatus =
    assessment.bestGrade === null || assessment.passingGrade === 0 ? null : assessment.bestGrade >= assessment.passingGrade ? "pass" : "fail";

  return (
    <>
      <div className="lesson-course">
        <Link className="lesson-course-title" href={`/cursos/${lesson.module.courseId}`}>{lesson.module.course.title}</Link>
        <div className="lesson-course-progress">
          <span className="lesson-course-count"><strong>{progress.progress}%</strong> · {progress.completedLessons} de {progress.totalLessons} aulas</span>
          <div className="lesson-course-bar" role="progressbar" aria-valuenow={progress.progress} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso no curso">
            <span style={{ width: `${progress.progress}%` }} />
          </div>
        </div>
      </div>
      <div className="lesson-layout modules-left">
        <div className="lesson-main">
          <p className="crumbs">{lesson.module.title}</p>
          <h1>{lesson.title}</h1>
          <CourseNotice html={lesson.module.course.message} />
          <div className={`lesson-stage${video ? "" : " no-video"}${hasAssessment ? "" : " no-cards"}`}>
            {/* O material em PDF abre aqui, no lugar do vídeo. */}
            <div className="stage-main">
              <div id={MATERIAL_SLOT_ID} />
              {video && <div className="video" dangerouslySetInnerHTML={{ __html: video }} />}
              {lesson.materialUrl && <MaterialViewer url={lesson.materialUrl} />}
              <MaterialList materials={materials.filter((m) => m.lessonId === id)} />
            </div>
            {hasAssessment && (
              <aside className="lesson-cards">
                {hasAssessment && (
                  <div className={`square-tile${gradeStatus ? ` is-${gradeStatus}` : ""}`}>
                    <span className="square-tile-icon">{gradeStatus === "fail" ? <FiAlertCircle size={18} /> : <FiAward size={18} />}</span>
                    <span className="square-tile-label">Nota</span>
                    <strong className="square-tile-value">{assessment.bestGrade !== null ? assessment.bestGrade.toFixed(1) : "–"}</strong>
                    <span className="square-tile-sub">{assessment.bestGrade !== null ? "maior nota obtida" : "ainda sem nota"}</span>
                    {gradeStatus === "fail" && (
                      <span className="grade-flag is-fail">Abaixo da média ({assessment.passingGrade.toFixed(1)})</span>
                    )}
                    {gradeStatus === "pass" && <span className="grade-flag is-pass">Aprovado</span>}
                  </div>
                )}
                {hasAssessment && (
                  <div className="square-tile">
                    <span className="square-tile-icon"><FiClipboard size={18} /></span>
                    <span className="square-tile-label">Avaliação</span>
                    <strong className="square-tile-value">{assessment.attemptsUsed}<small>/{assessment.maxAttempts}</small></strong>
                    <span className="square-tile-sub">tentativas · {assessment.questions} questões</span>
                    {assessment.canAttempt ? (
                      <form action={startAttempt} className="square-tile-action">
                        <input type="hidden" name="lessonId" value={id} />
                        <button className="button accent">{assessment.openAttemptId ? "Continuar" : "Fazer avaliação"}</button>
                      </form>
                    ) : (
                      <span className="square-tile-sub square-tile-action">Tentativas esgotadas</span>
                    )}
                  </div>
                )}
              </aside>
            )}
          </div>

          <div className="rich-text" dangerouslySetInnerHTML={{ __html: text }} />
        </div>
        <CourseModules modules={progress.modules} currentLessonId={id} />
      </div>
    </>
  );
}
