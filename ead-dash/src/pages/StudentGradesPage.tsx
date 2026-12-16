import { useState } from "react";
import { api } from "../api";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { FiBriefcase, FiClock, FiCreditCard, FiDownload, FiEdit2, FiMail, FiMapPin, FiPhone } from "react-icons/fi";
import { Avatar } from "../Avatar";
import { exportCsv, exportPdf, type Column } from "../export";
import { EmailLink, PhoneLink } from "../Contact";
import type { Profile } from "../ProfileFields";
import { useLoad } from "../useLoad";
import { RulesCard } from "./RulesCard";
import { accessOf, bestOf, grade, pill, plain, ruleList, type Lesson, type Report } from "./grades";

type Course = { id: number; title: string };
type Detail = Profile & {
  id: number;
  imageId: number | null;
  name: string;
  email: string | null;
  lastLoginAt: string | null;
  enrollments: { active: boolean; course: Course }[];
};

// Tela de notas de um aluno: dados em cima e, embaixo, uma coluna por aula.
export function StudentGradesPage() {
  const { id = "" } = useParams();
  return <StudentGrades key={id} id={id} />;
}

function StudentGrades({ id }: { id: string }) {
  const [params] = useSearchParams();
  const { data, error } = useLoad<{ student: Detail }>(`/admin/students/${id}`);
  const all = useLoad<{ courses: Course[] }>("/admin/courses");
  if (!data) return error ? <p className="alert" role="alert">{error}</p> : <p className="muted">Carregando...</p>;

  const s = data.student;
  const courses = s.enrollments.map((e) => e.course);
  const courseId = Number(params.get("curso")) || courses[0]?.id || 0;
  // Notas antigas podem ser de um curso em que o aluno não está matriculado.
  const other = courses.some((c) => c.id === courseId) ? undefined : all.data?.courses.find((c) => c.id === courseId);
  const options = other ? [other, ...courses] : courses;
  // O curso vem do filtro da tela Alunos; aqui só é exibido.
  const courseTitle = options.find((c) => c.id === courseId)?.title;

  const phone = s.cell || s.phone;
  const info = [
    { icon: FiMail, label: "E-mail", value: s.email && <EmailLink email={s.email} /> },
    { icon: FiPhone, label: "Telefone", value: phone && <PhoneLink phone={phone} /> },
    { icon: FiCreditCard, label: "CPF", value: s.cpf },
    { icon: FiClock, label: "Último login", value: s.lastLoginAt ? new Date(s.lastLoginAt).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "Nunca entrou" },
    { icon: FiBriefcase, label: "Empresa", value: s.store },
    { icon: FiMapPin, label: "Cidade/UF", value: [s.city, s.stateId].filter(Boolean).join("/") },
  ];

  return (
    <div className="sg">
      <p>{courseId ? <Link to={`/cursos/${courseId}?aba=alunos`}>← Alunos do curso</Link> : <Link to="/alunos">← Alunos</Link>}</p>
      <header className="sg-head">
        <Avatar name={s.name} imageId={s.imageId} large />
        <div className="sg-title">
          <h1>{s.name || "(sem nome)"}</h1>
          <p>Notas do aluno</p>
        </div>
        {courseTitle && <p className="sg-course">{courseTitle}</p>}
        <Link className="sg-edit" to={`/alunos/${s.id}`}><FiEdit2 aria-hidden="true" /> Editar dados</Link>
      </header>
      <section className="sg-panel" aria-label="Dados do aluno">
        <dl className="sg-info">
          {info.map(({ icon: Icon, label, value }) => (
            <div key={label}>
              <span className="sg-icon" aria-hidden="true"><Icon size={16} /></span>
              <div><dt>{label}</dt><dd>{value || "-"}</dd></div>
            </div>
          ))}
        </dl>
      </section>
      {courseId ? <CourseColumns key={courseId} accountId={s.id} courseId={courseId} /> : <p className="muted">Aluno sem matrículas.</p>}
    </div>
  );
}

function CourseColumns({ accountId, courseId }: { accountId: number; courseId: number }) {
  const [busy, setBusy] = useState(false);
  const { data, error, reload, setError } = useLoad<Report>(`/admin/reports/course-grades?courseId=${courseId}`);
  const [saving, setSaving] = useState(false);
  const MAX_ATTEMPTS = 3;
  const MAX_EXTRA = 20;
  async function setExtra(accountId: number, lessonId: number, extra: number) {
    setSaving(true);
    setError("");
    try {
      await api("/admin/attempt-extras", "PUT", { accountId, lessonId, extra });
      await reload();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  if (!data) return error ? <p className="alert" role="alert">{error}</p> : <p className="muted">Carregando...</p>;
  if (data.allLessons.length === 0) return <p className="muted">Este curso não tem aulas ativas.</p>;

  const student = data.students.find((x) => x.accountId === accountId);
  const modules: { title: string; lessons: Lesson[] }[] = [];
  for (const l of data.allLessons) {
    const last = modules[modules.length - 1];
    if (last?.title === l.module) last.lessons.push(l);
    else modules.push({ title: l.module, lessons: [l] });
  }

  const done = student?.done ?? 0;
  const total = data.lessons.length;
  const percent = total ? Math.round((done / total) * 100) : 0;
  const average = student?.average ?? null;
  const required = data.course.average;
  const isDone = (l: Lesson) => Boolean(student && grade(bestOf(student, l.id)));

  const slug = (text: string) => plain(text).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const file = `notas-${slug(student?.name ?? "aluno")}-${slug(data.course.title)}`;
  const situation = (l: Lesson) => {
    if (!l.hasAssessment) return "Sem avaliação";
    const best = student ? bestOf(student, l.id) : null;
    if (best === null || best === undefined) return "Não fez";
    if (!l.passingGrade) return "Sem mínima";
    return best < l.passingGrade ? "Abaixo da mínima" : "Atingiu a mínima";
  };
  const tone = (l: Lesson) => (situation(l) === "Abaixo da mínima" ? ("bad" as const) : ("" as const));
  const lines: Column<Lesson>[] = [
    { label: "Módulo", value: (l) => l.module },
    { label: "Aula", value: (l) => l.title },
    { label: "Maior nota", value: (l) => (l.hasAssessment ? grade(student ? bestOf(student, l.id) : null) : "S/A"), tone },
    { label: "Nota mínima", value: (l) => (l.passingGrade ? grade(l.passingGrade) : "") },
    { label: "Situação", value: situation, tone },
    { label: "Acesso", value: (l) => accessOf(student, l.id) },
  ];
  const info = `${data.course.title} | Feitas: ${done} de ${total} | Média do curso: ${grade(average) || "-"} | S/A: sem avaliação | Gerado em ${new Date().toLocaleDateString("pt-BR")}`;

  async function pdf() {
    setBusy(true);
    try {
      await exportPdf(`${file}.pdf`, `Notas: ${student?.name || "(sem nome)"}`, info, lines, data!.allLessons, undefined, undefined, ruleList(data!));
    } catch {
      alert("Não foi possível gerar o PDF.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <RulesCard report={data} />
      <section className="sg-summary" aria-label="Resumo do curso">
        <div className="sg-average">
          <span>Média do curso</span>
          <strong><span className={pill(average, required)}>{grade(average) || "-"}</span></strong>
          <small>{required > 0 ? `Média exigida: ${grade(required)}` : "Sem média exigida"}</small>
        </div>
        <div className="sg-panel sg-progress">
          <div className="sg-progress-top"><span>Progresso total</span><strong>{done} <em>/ {total} avaliações</em></strong></div>
          <div className="sg-bar" role="progressbar" aria-label="Avaliações feitas" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${percent}%` }} /></div>
          <div className="sg-marks" aria-hidden="true"><span>0%</span><span>25%</span><span>50%</span><span>75%</span><span>100%</span></div>
        </div>
      </section>
      <div className="sg-export">
        <button type="button" className="sg-edit" onClick={() => exportCsv(`${file}.csv`, lines, data.allLessons)}><FiDownload aria-hidden="true" /> CSV</button>
        <button type="button" className="sg-edit" disabled={busy} onClick={pdf}><FiDownload aria-hidden="true" /> {busy ? "Gerando..." : "PDF"}</button>
      </div>
      {modules.map((m, i) => (
        <section className="sg-panel" key={i}>
          <div className="sg-module"><h2>{m.title}</h2><span>{m.lessons.filter(isDone).length} / {m.lessons.filter((l) => l.hasAssessment).length} feitas</span></div>
          <ul className="sg-lessons">
            {m.lessons.map((l) => {
              if (!l.hasAssessment) return (
                <li key={l.id} className="is-empty">
                  <span className="sg-lesson">{l.title}</span>
                  <strong>S/A</strong>
                  <small>Sem avaliação</small>
                  <small>{accessOf(student, l.id)}</small>
                </li>
              );
              const best = student ? bestOf(student, l.id) : null;
              const value = grade(best);
              const bad = Boolean(value && l.passingGrade > 0 && (best ?? 0) < l.passingGrade);
              const at = student?.grades.find((g) => g.lessonId === l.id)?.bestAt;
              const when = at ? new Date(at).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : null;
              return (
                <li key={l.id} className={value ? (bad ? "is-bad" : "is-ok") : "is-empty"}>
                  <span className="sg-lesson">{l.title}</span>
                  <strong>{value || "–"}</strong>
                  <small>{!value ? "Não fez" : bad ? `Abaixo da mínima (${grade(l.passingGrade)})` : l.passingGrade > 0 ? `Mínima ${grade(l.passingGrade)}` : "Melhor nota"}</small>
                  <small>{accessOf(student, l.id)}</small>
                  {when && <time className="sg-when" dateTime={at ?? undefined}>Feita em {when}</time>}
                  {student && (() => {
                    const attempts = student.grades.find((g) => g.lessonId === l.id)?.attempts ?? 0;
                    const extra = student.extras.find((x) => x.lessonId === l.id)?.extra ?? 0;
                    const allowed = MAX_ATTEMPTS + extra;
                    // Só libera tentativa a quem gastou as tentativas e ainda não atingiu a média da aula.
                    const best = bestOf(student, l.id) ?? null;
                    const reached = l.passingGrade > 0 && best !== null && best >= l.passingGrade;
                    return (
                      <div className="sg-attempts">
                        <small className={attempts >= allowed ? "is-out" : undefined}>{attempts} de {allowed} tentativas</small>
                        <span className="sg-try-buttons">
                          {attempts >= allowed && !reached && <button type="button" className="sg-try" disabled={saving || extra >= MAX_EXTRA} onClick={() => setExtra(student.accountId, l.id, extra + 1)}>+ Tentativa</button>}
                          {extra > 0 && <button type="button" className="sg-try" disabled={saving} aria-label={`Retirar uma tentativa extra em ${l.title}`} title="Retirar uma tentativa extra" onClick={() => setExtra(student.accountId, l.id, extra - 1)}>−1</button>}
                        </span>
                      </div>
                    );
                  })()}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}
