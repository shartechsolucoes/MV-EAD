import { useState, type FormEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { SortHeads } from "../SortTh";
import { Avatar, PhotoEditor } from "../Avatar";
import { EmailLink } from "../Contact";
import { ProfileFields, StoreList, profileBody, type Profile } from "../ProfileFields";
import { RoleBadge, isStaff } from "../RoleBadge";
import { useLoad } from "../useLoad";
import { useSort, type Sort } from "../useSort";
import { AccessCard, useTypes } from "./Accounts";
import { ExportAccounts } from "./ExportAccounts";
import { CourseStudents } from "./CourseStudents";

type Request = {
  id: number;
  createdAt: string;
  account: { id: number; name: string; email: string | null };
  course: { id: number; title: string };
};
type Student = Profile & {
  id: number;
  imageId: number | null;
  username: string;
  name: string;
  email: string | null;
  active: boolean;
  accountTypeId: number;
  coordinator?: boolean;
  lastLoginAt: string | null;
};
type CourseRef = { id: number; title: string };
type StudentDetail = Student & {
  companyId: number | null;
  coordinator: boolean;
  enrollments: { active: boolean; course: CourseRef }[];
  enrollmentRequests: { status: string; course: CourseRef }[];
  certificates: { issued: boolean; course: CourseRef }[];
};

const canImpersonate = (s: Student) => s.active && s.accountTypeId !== 1;

// A aba abre antes da chamada para não ser bloqueada como pop-up.
export async function impersonate(id: number | string, onError: (message: string) => void) {
  const tab = window.open("", "_blank");
  try {
    const { url } = await api<{ url: string }>(`/admin/students/${id}/impersonate`, "POST");
    if (tab) {
      tab.opener = null;
      tab.location.href = url;
    } else location.assign(url);
  } catch (e) {
    tab?.close();
    onError((e as Error).message);
  }
}

const day = (value: string | null) => (value ? new Date(value).toLocaleDateString("pt-BR") : "-");

export function RequestsPage() {
  const { data, error, reload, setError } = useLoad<{ requests: Request[] }>("/admin/enrollment-requests?status=PENDING");
  const { rows, sort, setSort } = useSort(data?.requests, {
    name: (r) => r.account.name,
    email: (r) => r.account.email,
    course: (r) => r.course.title,
    date: (r) => r.createdAt,
  }, { key: "date", dir: "asc" });

  async function approve(r: Request) {
    try {
      await api("/admin/enrollments", "POST", { accountId: r.account.id, courseId: r.course.id });
      await reload();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <>
      <h1>Liberações pendentes</h1>
      {error && <p className="alert" role="alert">{error}</p>}
      {data?.requests.length === 0 && <p className="muted">Nenhuma solicitação pendente.</p>}
      {rows && rows.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead><tr><SortHeads columns={[["name", "Aluno"], ["email", "E-mail"], ["course", "Curso"], ["date", "Data"]]} sort={sort} onSort={setSort} /><th /></tr></thead>
            <tbody>
              {rows?.map((r) => (
                <tr key={r.id}>
                  <td><Link to={`/alunos/${r.account.id}`}>{r.account.name}</Link></td>
                  <td><EmailLink email={r.account.email} /></td>
                  <td>{r.course.title}</td>
                  <td>{day(r.createdAt)}</td>
                  <td><button className="button small" onClick={() => approve(r)}>Liberar</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export function StudentsPage() {
  // A busca fica no endereço: a do topo do painel também chega aqui.
  const [params, setParams] = useSearchParams();
  const search = params.get("q") ?? "";
  const page = Math.max(1, Number(params.get("p")) || 1);
  const courseId = params.get("curso") ?? "";
  const store = params.get("empresa") ?? "";
  const go = (q: string, p: number, curso = courseId, empresa = store) => setParams({ ...(empresa ? { empresa } : {}), ...(curso ? { curso } : {}), ...(q ? { q } : {}), ...(p > 1 ? { p: String(p) } : {}) });
  const courses = useLoad<{ courses: CourseRef[] }>("/admin/courses");
  const { typeName } = useTypes();
  const [sort, setSort] = useState<Sort>({ key: "name", dir: "asc" });
  const query = new URLSearchParams({ page: String(page), sort: sort.key, dir: sort.dir, ...(search ? { search } : {}), ...(store ? { store } : {}) });
  const { data, error, setError } = useLoad<{ total: number; pageSize: number; students: Student[] }>(courseId ? null : `/admin/students?${query}`);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    go(String(f.get("q")).trim(), 1, courseId, String(f.get("empresa")).trim());
  }

  return (
    <>
      <h1>Alunos{!courseId && data && ` (${data.total})`}</h1>
      <form className="searchbar" onSubmit={submit}>
        <input key={search} name="q" defaultValue={search} placeholder={courseId ? "Nome ou e-mail" : "Nome, e-mail, usuário ou CPF"} aria-label="Buscar" />
        <input key={`empresa-${store}`} name="empresa" type="search" list="student-stores" defaultValue={store} placeholder="Empresa / loja" aria-label="Filtrar por empresa" />
        <StoreList id="student-stores" />
        <select value={courseId} onChange={(e) => go(search, 1, e.target.value)} aria-label="Curso">
          <option value="">Todos os cursos</option>
          {courses.data?.courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
        <button className="button">Buscar</button>
      </form>
      {(error || courses.error) && <p className="alert" role="alert">{error || courses.error}</p>}
      {courseId ? <CourseStudents key={courseId} courseId={courseId} search={search} store={store} /> : <>
      <ExportAccounts filename="alunos" title="Alunos" typeName={typeName} filters={{ sort: sort.key, dir: sort.dir, ...(search ? { search } : {}), ...(store ? { store } : {}) }} />
      <div className="table-wrap">
        <table>
          <thead><tr><SortHeads columns={[["name", "Nome"], ["email", "E-mail"], ["username", "Usuário"], ["store", "Empresa"], ["lastLoginAt", "Último acesso"], ["active", "Situação"]]} sort={sort} onSort={(s) => { setSort(s); go(search, 1); }} /><th></th></tr></thead>
          <tbody>
            {data?.students.map((s) => (
              <tr key={s.id} className={isStaff(s) ? "is-staff" : undefined}>
                <td><span className="person"><Avatar name={s.name} imageId={s.imageId} /><Link to={`/alunos/${s.id}`}>{s.name || "(sem nome)"}</Link><RoleBadge accountTypeId={s.accountTypeId} coordinator={s.coordinator} /></span></td>
                <td><EmailLink email={s.email} /></td>
                <td>{s.username}</td>
                <td>{s.store}</td>
                <td>{day(s.lastLoginAt)}</td>
                <td>{s.active ? "Ativo" : "Inativo"}</td>
                <td>
                  {canImpersonate(s) && (
                    <button className="button small ghost" onClick={() => impersonate(s.id, setError)} title="Abre a área do aluno logado como esta conta">Entrar como</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="pager">
        <button className="button small" disabled={page <= 1} onClick={() => go(search, page - 1)}>Anterior</button>
        <span>Página {page} de {pages}</span>
        <button className="button small" disabled={page >= pages} onClick={() => go(search, page + 1)}>Próxima</button>
      </div>
      </>}
    </>
  );
}

export function StudentDetailPage() {
  const { id = "" } = useParams();
  const { data, error, reload, setError } = useLoad<{ student: StudentDetail }>(`/admin/students/${id}`);
  const companies = useLoad<{ companies: { id: number; name: string }[] }>("/admin/companies").data?.companies ?? [];
  const [saved, setSaved] = useState("");
  const student = data?.student;

  async function run(action: () => Promise<unknown>, message: string) {
    try {
      setSaved("");
      await action();
      await reload();
      setSaved(message);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const login = String(f.get("username")).trim();
    void run(() => api(`/admin/students/${id}`, "PATCH", {
      name: f.get("name"),
      email: f.get("email"),
      // Só envia o usuário quando muda: há logins antigos fora do formato atual.
      ...(login !== student?.username.trim() ? { username: login } : {}),
      ...profileBody(f),
      active: f.get("active") === "on",
      companyId: f.get("companyId") ? Number(f.get("companyId")) : null,
      coordinator: f.get("coordinator") === "on",
    }), "Dados salvos.");
  }

  if (!student) return error ? <p className="alert" role="alert">{error}</p> : <p className="muted">Carregando...</p>;
  const pair = (courseId: number) => ({ accountId: student.id, courseId });

  return (
    <>
      <div className="title-row">
        <h1>{student.name || "(sem nome)"} <RoleBadge accountTypeId={student.accountTypeId} coordinator={student.coordinator} /></h1>
        {canImpersonate(student) && (
          <button className="button small ghost" onClick={() => impersonate(id, setError)} title="Abre a área do aluno logado como esta conta">Entrar como aluno</button>
        )}
      </div>
      {error && <p className="alert" role="alert">{error}</p>}
      {saved && <p className="alert ok" role="status">{saved}</p>}

      <PhotoEditor accountId={student.id} name={student.name} imageId={student.imageId} onChange={async (message) => { await reload(); setSaved(message); }} />

      <form className="card form" key={student.id} onSubmit={save}>
        <div className="columns">
          <label className="field"><span>Nome</span><input name="name" defaultValue={student.name} required /></label>
          <label className="field"><span>E-mail</span><input name="email" type="email" defaultValue={student.email ?? ""} required /></label>
          <label className="field"><span>Usuário</span><input name="username" maxLength={60} defaultValue={student.username} required /></label>
        </div>
        <h3>Dados pessoais</h3>
        <ProfileFields value={student} />
        <h3>Empresa</h3>
        <div className="columns">
          {/* key: recria o select quando a lista chega, para o valor inicial valer. */}
          <label className="field" key={companies.length}>
            <span>Empresa</span>
            <select name="companyId" defaultValue={student.companyId ?? ""}>
              <option value="">Sem empresa</option>
              {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
        </div>
        <label className="check"><input name="coordinator" type="checkbox" defaultChecked={student.coordinator} /> Coordenador: acompanha os alunos desta empresa na área do aluno (contas do tipo Tutor já acompanham)</label>
        <label className="check"><input name="active" type="checkbox" defaultChecked={student.active} /> Conta ativa</label>
        <button className="button">Salvar</button>
      </form>

      <AccessCard key={`${student.id}-${student.accountTypeId}`} accountId={student.id} accountTypeId={student.accountTypeId} onSaved={async (message) => { await reload(); setSaved(message); }} />

      <div className="card">
        <h2>Cursos</h2>
        {student.enrollments.length === 0 && <p className="muted">Sem matrículas.</p>}
        {student.enrollments.map((m) => {
          const certified = student.certificates.some((c) => c.course.id === m.course.id && c.issued);
          return (
            <div className="row" key={m.course.id}>
              <span>{m.course.title} <span className="muted">({m.active ? "liberado" : "revogado"})</span></span>
              <span className="actions">
                <Link className="button small" to={`/alunos/${student.id}/notas?curso=${m.course.id}`}>Ver notas</Link>
                {m.active ? (
                  <button className="button small ghost" onClick={() => run(() => api("/admin/enrollments", "DELETE", pair(m.course.id)), "Acesso revogado.")}>Revogar</button>
                ) : (
                  <button className="button small" onClick={() => run(() => api("/admin/enrollments", "POST", pair(m.course.id)), "Acesso liberado.")}>Liberar</button>
                )}
                <button className="button small ghost" onClick={() => run(() => api("/admin/certificates", "PUT", { ...pair(m.course.id), issued: !certified }), "Certificado atualizado.")}>
                  {certified ? "Desmarcar certificado" : "Marcar certificado"}
                </button>
              </span>
            </div>
          );
        })}
      </div>

      {student.enrollmentRequests.some((r) => r.status === "PENDING") && (
        <div className="card">
          <h2>Solicitações pendentes</h2>
          {student.enrollmentRequests.filter((r) => r.status === "PENDING").map((r) => (
            <div className="row" key={r.course.id}>
              <span>{r.course.title}</span>
              <button className="button small" onClick={() => run(() => api("/admin/enrollments", "POST", pair(r.course.id)), "Acesso liberado.")}>Liberar</button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
