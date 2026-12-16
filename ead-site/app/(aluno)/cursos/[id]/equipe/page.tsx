import Link from "next/link";
import { notFound } from "next/navigation";
import { FiAward, FiCheck, FiDownload, FiFileText } from "react-icons/fi";
import { TeamPasswordButton } from "@/components/TeamPasswordButton";
import { TeamProfileButton, type TeamProfile } from "@/components/TeamProfileButton";
import { api, load } from "@/lib/api";

type Lesson = { id: number; title: string; completed: boolean; bestGrade: number | null; passingGrade: number; hasAssessment: boolean };
type Student = {
  id: number;
  me: boolean;
  coordinator: boolean;
  name: string;
  imageId: number | null;
  lastLoginAt: string | null;
  profile: TeamProfile;
  certificate: boolean;
  started: boolean;
  progress: number;
  completedLessons: number;
  totalLessons: number;
  belowAverage: number;
  assessmentsDone: number;
  assessmentsTotal: number;
  average: number | null;
  modules: { id: number; title: string; lessons: Lesson[] }[];
};
type Team = { company: { name: string }; course: { id: number; title: string; average: number }; students: Student[] };

const day = (v: string | null) => (v ? new Date(v).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "Nunca");
const grade = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

/** Acompanhamento do coordenador: alunos da empresa dele neste curso. Só leitura. */
export default async function TeamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await api<Team>(`/me/team/courses/${Number(id)}`);
  if (!result.ok && (result.status === 403 || result.status === 404)) notFound();
  const { company, course, students } = await load<Team>(`/me/team/courses/${Number(id)}`);
  const certified = students.filter((s) => s.certificate).length;
  const notStarted = students.filter((s) => !s.started).length;
  const mean = students.length ? Math.round(students.reduce((sum, s) => sum + s.progress, 0) / students.length) : 0;

  return (
    <div className="team">
      <p className="crumbs"><Link href="/equipe">Minha equipe</Link> <span>›</span> {course.title}</p>
      <div className="team-title">
        <h1>Minha equipe</h1>
        {/* Link comum: o navegador baixa a planilha direto. */}
        {students.length > 0 && (
          <span className="team-actions">
            <a className="button tour-back" href={`/cursos/${course.id}/equipe/relatorio`} download><FiDownload size={15} /> Planilha</a>
            <Link className="button" href={`/cursos/${course.id}/equipe/pdf`}><FiFileText size={15} /> Relatório em PDF</Link>
          </span>
        )}
      </div>
      <p className="muted">Alunos de <strong>{company.name}</strong> com acesso a {course.title}.{course.average > 0 && ` Média para o certificado: ${grade(course.average)}.`}</p>

      <div className="team-stats">
        <div className="card"><strong>{students.length}</strong><span>alunos</span></div>
        <div className="card"><strong>{mean}%</strong><span>progresso médio</span></div>
        <div className="card"><strong>{notStarted}</strong><span>não começaram</span></div>
        <div className="card"><strong>{certified}</strong><span>com certificado</span></div>
      </div>

      {students.length === 0 && <p className="card muted">Nenhum aluno da sua empresa tem acesso a este curso.</p>}

      <div className="team-list">
        {students.map((s) => (
          <details key={s.id} className="card team-row">
            <summary>
              <span className="avatar">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {s.imageId ? <img src={`/img/${s.imageId}`} alt="" /> : s.name.slice(0, 2).toUpperCase()}
              </span>
              <span className="team-name">
                <strong>{s.name}{s.coordinator && <span className="team-me is-coord">coordenador</span>}{s.me && <span className="team-me">você</span>}</strong>
                <small>Último acesso: {day(s.lastLoginAt)}</small>
              </span>
              <span className="team-progress" title={`${s.completedLessons} de ${s.totalLessons} aulas`}>
                <span className="progress"><span style={{ width: `${s.progress}%` }} /></span>
                <small>{s.progress}% · {s.completedLessons}/{s.totalLessons} aulas</small>
              </span>
              <span className="team-grade">
                <strong>{s.average === null ? "–" : grade(s.average)}</strong>
                <small>{s.assessmentsDone}/{s.assessmentsTotal} avaliações{s.belowAverage > 0 && ` · ${s.belowAverage} abaixo`}</small>
              </span>
              <span className={s.certificate ? "team-badge is-ok" : "team-badge"}>
                {s.certificate ? <><FiAward size={14} /> Certificado</> : s.started ? "Em andamento" : "Não começou"}
              </span>
              <span className="team-row-actions">
                <TeamProfileButton name={s.name} imageId={s.imageId} lastLoginAt={s.lastLoginAt} profile={s.profile} />
                {/* A própria senha o coordenador troca em Minha conta. */}
                {!s.me && !s.coordinator && <TeamPasswordButton studentId={s.id} name={s.name} />}
              </span>
            </summary>
            <div className="team-detail">
              <p className="team-detail-actions">
                <Link className="button" href={`/cursos/${course.id}/equipe/pdf?aluno=${s.id}`}><FiFileText size={15} /> Relatório deste aluno (PDF)</Link>
              </p>
              {s.modules.map((m) => (
                <section key={m.id}>
                  <h3>{m.title}</h3>
                  <ul>
                    {m.lessons.map((l) => (
                      <li key={l.id} className={l.completed ? "is-done" : undefined}>
                        <span className="team-check" aria-label={l.completed ? "Concluída" : "Pendente"}>{l.completed && <FiCheck size={13} />}</span>
                        <span>{l.title}</span>
                        {l.hasAssessment && (
                          <span className={l.bestGrade !== null && l.bestGrade < l.passingGrade ? "team-note is-low" : "team-note"}>
                            {l.bestGrade === null ? "sem avaliação" : `nota ${grade(l.bestGrade)}`}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}
