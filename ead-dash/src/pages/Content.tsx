import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { FiBookOpen, FiGrid, FiList } from "react-icons/fi";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { API_URL, api } from "../api";
import { AvatarStack } from "../Avatar";
import { CourseCover } from "../CourseCover";
import { HtmlEditor } from "../HtmlEditor";
import { SortHeads } from "../SortTh";
import { useLoad } from "../useLoad";
import { useSort } from "../useSort";
import { CertificateForm } from "./CertificateForm";
import { CourseGradesTab } from "./CourseGradesTab";
import { CourseMaterials } from "./CourseMaterials";
import { CourseStudents } from "./CourseStudents";
import { HotsiteForm, type Hotsite } from "./HotsiteForm";

type CourseRow = { id: number; title: string; imageId: number | null; students: { id: number; name: string; imageId: number | null }[]; active: boolean; workload: string; completed: number | null; _count: { modules: number; enrollments: number } };
type Lesson = { id: number; title: string; description: string; active: boolean; average: string; sortOrder: number; materialUrl: string | null };
type Module = { id: number; title: string; active: boolean; average: string; availableFrom: string | null; lessons: Lesson[] };
type Course = { id: number; title: string; imageId: number | null; description: string; message: string | null; color: string | null; hotsite: Hotsite | null; active: boolean; average: string; price: string; workload: string; modules: Module[] };
type Answer = { id: number; title: string; score: number; active: boolean };
type Question = { id: number; title: string; active: boolean; sortOrder: number; answers: Answer[] };

function AddForm({ label, onAdd, children }: { label: string; onAdd: (f: FormData) => Promise<void>; children: ReactNode }) {
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    await onAdd(new FormData(form));
    form.reset();
  }
  return (
    <form className="inline-form" onSubmit={submit}>
      {children}
      <button className="button small">{label}</button>
    </form>
  );
}

function ActiveToggle({ active, onToggle }: { active: boolean; onToggle: () => void }) {
  return <button type="button" className="button small ghost" onClick={onToggle}>{active ? "Desativar" : "Ativar"}</button>;
}

// Escolha de cards ou lista, guardada só neste navegador.
const VIEW_KEY = "ead-dash:cursos-visao";
type CourseView = "cards" | "lista";

export function CoursesPage() {
  const { data, error, reload } = useLoad<{ courses: CourseRow[] }>("/admin/courses");
  // Cards: ativos primeiro, depois pelo título. Lista: ordem escolhida nas colunas.
  const cards = data?.courses.slice().sort((a, b) => Number(b.active) - Number(a.active) || a.title.localeCompare(b.title, "pt-BR"));
  const { rows, sort, setSort } = useSort(data?.courses, {
    title: (c) => c.title,
    modules: (c) => c._count.modules,
    enrollments: (c) => c._count.enrollments,
    completed: (c) => c.completed,
    active: (c) => (c.active ? "Ativo" : "Inativo"),
  }, { key: "title", dir: "asc" });
  const [view, setView] = useState<CourseView>(() => (localStorage.getItem(VIEW_KEY) === "lista" ? "lista" : "cards"));
  function changeView(next: CourseView) {
    setView(next);
    localStorage.setItem(VIEW_KEY, next);
  }

  const dialog = useRef<HTMLDialogElement>(null);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");

  function openNew() {
    setCreateError("");
    dialog.current?.showModal();
  }

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setCreating(true);
    setCreateError("");
    try {
      await api("/admin/courses", "POST", { title: new FormData(form).get("title"), active: false });
      await reload();
      form.reset();
      dialog.current?.close();
    } catch (err) {
      setCreateError((err as Error).message);
    } finally {
      setCreating(false);
    }
  }

  return (
    <>
      <div className="page-head">
        <h1>Cursos</h1>
        <div className="page-head-actions">
          <div className="segmented view-switch" role="group" aria-label="Forma de exibir os cursos">
            <button type="button" className={view === "cards" ? "is-active" : undefined} aria-pressed={view === "cards"} onClick={() => changeView("cards")} title="Cards"><FiGrid size={16} /> Cards</button>
            <button type="button" className={view === "lista" ? "is-active" : undefined} aria-pressed={view === "lista"} onClick={() => changeView("lista")} title="Lista"><FiList size={16} /> Lista</button>
          </div>
          <button type="button" className="button" onClick={openNew}>Novo curso</button>
        </div>
      </div>
      {error && <p className="alert" role="alert">{error}</p>}
      {data && !cards?.length && <p className="muted">Nenhum curso cadastrado.</p>}
      {view === "lista" ? !!rows?.length && (
        <div className="table-wrap">
          <table>
            <thead><tr><SortHeads columns={[["title", "Curso"], ["modules", "Módulos"], ["enrollments", "Matrículas"], ["completed", "Concluíram"], ["active", "Situação"]]} sort={sort} onSort={setSort} /></tr></thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td><span className="person"><CourseCover imageId={c.imageId} /><Link to={`/cursos/${c.id}`}>{c.title}</Link></span></td>
                  <td>{c._count.modules}</td>
                  <td><span className="person">{c._count.enrollments}<AvatarStack people={c.students} total={c._count.enrollments} /></span></td>
                  <td>{c.completed === null ? <span className="muted" title="Curso sem avaliações">-</span> : c.completed > 0 ? <Link to={`/cursos/${c.id}?aba=notas`}>{c.completed}</Link> : 0}</td>
                  <td><span className={c.active ? "status-pill is-on" : "status-pill"}>{c.active ? "Ativo" : "Inativo"}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
      <div className="course-cards">
        {cards?.map((c) => (
          <Link key={c.id} to={`/cursos/${c.id}`} className={c.active ? "course-card" : "course-card is-off"}>
            <span className="course-card-cover">
              {c.imageId ? <img src={`${API_URL}/images/${c.imageId}`} alt="" /> : <FiBookOpen size={34} />}
            </span>
            <span className="course-card-body">
              <span className="course-card-head">
                <strong>{c.title}</strong>
                <span className={c.active ? "status-pill is-on" : "status-pill"}>{c.active ? "Ativo" : "Inativo"}</span>
              </span>
              {c.workload && <small className="muted">{c.workload}</small>}
              <span className="course-card-stats">
                <span><b>{c._count.modules}</b>{c._count.modules === 1 ? "módulo" : "módulos"}</span>
                <span><b>{c._count.enrollments}</b>{c._count.enrollments === 1 ? "matrícula" : "matrículas"}</span>
                <span title={c.completed === null ? "Curso sem avaliações" : undefined}><b>{c.completed ?? "-"}</b>{c.completed === 1 ? "concluiu" : "concluíram"}</span>
              </span>
              <span className="course-card-foot">
                {c._count.enrollments ? <AvatarStack people={c.students} total={c._count.enrollments} /> : <small className="muted">Nenhum aluno matriculado</small>}
              </span>
            </span>
          </Link>
        ))}
      </div>
      )}
      <dialog ref={dialog} className="modal" aria-labelledby="new-course-title">
        <form className="form" onSubmit={add}>
          <h2 id="new-course-title">Novo curso</h2>
          <p className="muted">O curso nasce inativo. Ative depois de preencher.</p>
          {createError && <p className="alert" role="alert">{createError}</p>}
          <label className="field"><span>Título</span><input name="title" required autoFocus /></label>
          <div className="modal-actions">
            <button type="button" className="button ghost" onClick={() => dialog.current?.close()}>Cancelar</button>
            <button className="button" disabled={creating}>{creating ? "Criando..." : "Criar curso"}</button>
          </div>
        </form>
      </dialog>
    </>
  );
}

const TABS = [
  ["dados", "Dados"],
  ["conteudo", "Módulos e aulas"],
  ["materiais", "Materiais"],
  ["alunos", "Alunos"],
  ["notas", "Notas"],
  ["certificado", "Certificado"],
  ["hotsite", "Hotsite"],
] as const;

export function CourseDetailPage() {
  const { id = "" } = useParams();
  return <CourseDetail key={id} id={id} />;
}

function CourseDetail({ id }: { id: string }) {
  // A aba fica no endereço. As já abertas continuam montadas, para não perder o que ainda não foi salvo.
  const [params, setParams] = useSearchParams();
  const tab = TABS.find(([key]) => key === params.get("aba"))?.[0] ?? "dados";
  const [opened, setOpened] = useState<string[]>([tab]);
  if (!opened.includes(tab)) setOpened([...opened, tab]);
  const { data, error, reload, setError } = useLoad<{ course: Course }>(`/admin/courses/${id}`);
  const [message, setMessage] = useState("");
  const course = data?.course;

  async function run(action: () => Promise<unknown>, done = "") {
    try {
      setMessage("");
      await action();
      await reload();
      setMessage(done);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (!course) return error ? <p className="alert" role="alert">{error}</p> : <p className="muted">Carregando...</p>;

  function saveCourse(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    void run(() => api(`/admin/courses/${course!.id}`, "PATCH", {
      title: f.get("title"),
      description: f.get("description"),
      message: f.get("message") || null,
      workload: f.get("workload"),
      price: Number(f.get("price")),
      average: Number(f.get("average")),
      active: f.get("active") === "on",
    }), "Curso salvo.");
  }

  function uploadImage(file: File | undefined) {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return setError("A imagem pode ter no máximo 2 MB.");
    void run(() => api(`/admin/courses/${course!.id}/image`, "PUT", file), "Imagem do curso enviada.");
  }

  function saveLesson(e: FormEvent<HTMLFormElement>, lesson: Lesson) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    void run(() => api(`/admin/lessons/${lesson.id}`, "PATCH", {
      title: f.get("title"),
      description: f.get("description"),
      average: Number(f.get("average")),
      sortOrder: Number(f.get("sortOrder")),
      materialUrl: String(f.get("materialUrl")).trim() || null,
    }), "Aula salva.");
  }

  function saveModule(e: FormEvent<HTMLFormElement>, module: Module) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    void run(() => api(`/admin/modules/${module.id}`, "PATCH", {
      title: f.get("title"),
      average: Number(f.get("average")),
      availableFrom: f.get("availableFrom") ? `${f.get("availableFrom")}T00:00:00-03:00` : null,
    }), "Módulo salvo.");
  }

  return (
    <>
      <p><Link to="/cursos">← Cursos</Link></p>
      <div className="course-title"><CourseCover imageId={course.imageId} large /><h1>{course.title}</h1></div>
      {error && <p className="alert" role="alert">{error}</p>}
      {message && <p className="alert ok" role="status">{message}</p>}

      <nav className="tabs" aria-label="Seções do curso">
        {TABS.map(([key, label]) => (
          <button key={key} type="button" className={key === tab ? "is-active" : undefined} aria-current={key === tab ? "page" : undefined} onClick={() => { setMessage(""); setError(""); setParams({ aba: key }, { replace: true }); }}>{label}</button>
        ))}
      </nav>

      {opened.includes("dados") && <div hidden={tab !== "dados"}>
      <form className="card form" key={course.id} onSubmit={saveCourse}>
        <label className="field"><span>Título</span><input name="title" defaultValue={course.title} required /></label>
        <div className="field">
          <span>Imagem do curso</span>
          {course.imageId && <img className="hotsite-thumb" src={`${API_URL}/images/${course.imageId}`} alt="Imagem atual do curso" />}
          <div className="color-field">
            <label className="button small">
              {course.imageId ? "Trocar" : "Enviar imagem"}
              <input type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={(e) => { uploadImage(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
            {course.imageId && <button type="button" className="button small ghost" onClick={() => run(() => api(`/admin/courses/${course.id}/image`, "DELETE"), "Imagem do curso removida.")}>Remover</button>}
          </div>
          <small className="muted">Aparece no painel e nos cards de curso do site. JPG, PNG ou WebP de até 2 MB.</small>
        </div>
        <div className="field"><span>Descrição</span><HtmlEditor key={course.id} name="description" rows={4} defaultValue={course.description} /></div>
        <div className="field">
          <span>Mensagem para os alunos</span>
          <HtmlEditor key={`${course.id}-message`} name="message" rows={4} defaultValue={course.message ?? ""} />
          <small className="muted">Aparece no topo da página do curso e de cada aula. Deixe vazio para não mostrar.</small>
        </div>
        <div className="columns">
          <label className="field"><span>Carga horária</span><input name="workload" defaultValue={course.workload} /></label>
          <label className="field"><span>Preço</span><input name="price" type="number" step="0.01" min="0" defaultValue={course.price} /></label>
          <label className="field"><span>Média</span><input name="average" type="number" step="0.01" min="0" defaultValue={course.average} /></label>
        </div>
        <label className="check"><input name="active" type="checkbox" defaultChecked={course.active} /> Curso ativo</label>
        <button className="button">Salvar curso</button>
      </form>

      </div>}

      {opened.includes("hotsite") && <div hidden={tab !== "hotsite"}>
      <HotsiteForm key={`hotsite-${course.id}`} courseId={course.id} hotsite={course.hotsite} color={course.color} onSaved={reload} />
      </div>}

      {opened.includes("materiais") && <div hidden={tab !== "materiais"}><CourseMaterials courseId={course.id} modules={course.modules} /></div>}
      {opened.includes("certificado") && <div hidden={tab !== "certificado"}><CertificateForm courseId={course.id} /></div>}
      {tab === "notas" && <CourseGradesTab courseId={course.id} />}
      {tab === "alunos" && <CourseStudents courseId={String(course.id)} />}

      {opened.includes("conteudo") && <div hidden={tab !== "conteudo"}>

      {course.modules.map((m) => (
        <section className="card" key={m.id}>
          <form className="inline-form" onSubmit={(e) => saveModule(e, m)}>
            <input name="title" defaultValue={m.title} aria-label="Título do módulo" required />
            <label className="compact">Média <input name="average" type="number" step="0.01" min="0" defaultValue={m.average} /></label>
            <label className="compact">Liberar em <input name="availableFrom" type="date" style={{ width: "auto" }} defaultValue={m.availableFrom ? new Date(m.availableFrom).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }) : ""} /></label>
            <button className="button small">Salvar módulo</button>
            <ActiveToggle active={m.active} onToggle={() => run(() => api(`/admin/modules/${m.id}`, "PATCH", { active: !m.active }))} />
          </form>
          {!m.active && <p className="muted">Módulo inativo.</p>}

          {m.lessons.map((l) => (
            <details key={l.id} className="lesson">
              <summary>{l.title}{!l.active && " (inativa)"}</summary>
              <form className="form" onSubmit={(e) => saveLesson(e, l)}>
                <label className="field"><span>Título</span><input name="title" defaultValue={l.title} required /></label>
                <div className="field"><span>Conteúdo</span><HtmlEditor key={l.id} name="description" rows={5} defaultValue={l.description} /></div>
                <div className="columns">
                  <label className="field"><span>Ordem</span><input name="sortOrder" type="number" defaultValue={l.sortOrder} /></label>
                  <label className="field"><span>Média</span><input name="average" type="number" step="0.01" min="0" defaultValue={l.average} /></label>
                  <label className="field"><span>Link do material antigo (URL)</span><input name="materialUrl" type="url" defaultValue={l.materialUrl ?? ""} /></label>
                </div>
                <div className="actions">
                  <button className="button small">Salvar aula</button>
                  <ActiveToggle active={l.active} onToggle={() => run(() => api(`/admin/lessons/${l.id}`, "PATCH", { active: !l.active }))} />
                  <Link to={`/aulas/${l.id}/perguntas`}>Perguntas</Link>
                </div>
              </form>
            </details>
          ))}

          <AddForm label="Adicionar aula" onAdd={(f) => run(() => api("/admin/lessons", "POST", { moduleId: m.id, title: f.get("title") }))}>
            <input name="title" placeholder="Título da nova aula" aria-label="Título da nova aula" required />
          </AddForm>
        </section>
      ))}

      <div className="card">
        <AddForm label="Adicionar módulo" onAdd={(f) => run(() => api("/admin/modules", "POST", { courseId: course.id, title: f.get("title") }))}>
          <input name="title" placeholder="Título do novo módulo" aria-label="Título do novo módulo" required />
        </AddForm>
      </div>
      </div>}
    </>
  );
}

export function LessonQuestionsPage() {
  const { id = "" } = useParams();
  const { data, error, reload, setError } = useLoad<{ questions: Question[] }>(`/admin/lessons/${id}/questions`);

  async function run(action: () => Promise<unknown>) {
    try {
      await action();
      await reload();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <>
      <h1>Perguntas da aula</h1>
      {error && <p className="alert" role="alert">{error}</p>}
      {data?.questions.map((q) => (
        <section className="card" key={q.id}>
          <div className="row">
            <strong>{q.title}{!q.active && " (inativa)"}</strong>
            <ActiveToggle active={q.active} onToggle={() => run(() => api(`/admin/questions/${q.id}`, "PATCH", { active: !q.active }))} />
          </div>
          {q.answers.map((a) => (
            <div className="row" key={a.id}>
              <span>{a.score !== 0 ? "✓ " : ""}{a.title}{!a.active && " (inativa)"}</span>
              <span className="actions">
                <button className="button small ghost" onClick={() => run(() => api(`/admin/answers/${a.id}`, "PATCH", { score: a.score !== 0 ? 0 : 1 }))}>
                  {a.score !== 0 ? "Marcar errada" : "Marcar certa"}
                </button>
                <ActiveToggle active={a.active} onToggle={() => run(() => api(`/admin/answers/${a.id}`, "PATCH", { active: !a.active }))} />
              </span>
            </div>
          ))}
          <AddForm label="Adicionar resposta" onAdd={(f) => run(() => api("/admin/answers", "POST", { questionId: q.id, title: f.get("title") }))}>
            <input name="title" placeholder="Nova resposta" aria-label="Nova resposta" required />
          </AddForm>
        </section>
      ))}
      <div className="card">
        <AddForm label="Adicionar pergunta" onAdd={(f) => run(() => api("/admin/questions", "POST", { lessonId: Number(id), title: f.get("title") }))}>
          <input name="title" placeholder="Nova pergunta" aria-label="Nova pergunta" required />
        </AddForm>
      </div>
    </>
  );
}
