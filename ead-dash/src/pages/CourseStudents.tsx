import { useState } from "react";
import { RoleBadge, isStaff } from "../RoleBadge";
import { formatPhone } from "../phone";
import { Link } from "react-router-dom";
import { FiAward, FiDownload, FiFileText, FiLogIn, FiUserCheck, FiUserX } from "react-icons/fi";
import { api } from "../api";
import { Avatar } from "../Avatar";
import { EmailLink, PhoneLink } from "../Contact";
import { exportCsv, exportPdf, type Column } from "../export";
import { SortHeads } from "../SortTh";
import { StoreList } from "../ProfileFields";
import { useLoad } from "../useLoad";
import { useSort } from "../useSort";
import { impersonate } from "./Students";
import { pill, toneFor } from "./grades";

type Status = "ACTIVE" | "REVOKED" | "PENDING";
type Row = {
  accountId: number;
  accountTypeId: number;
  coordinator: boolean;
  imageId: number | null;
  name: string;
  email: string | null;
  phone: string | null;
  city: string | null;
  state: string | null;
  store: string | null;
  status: Status;
  since: string;
  lastLoginAt: string | null;
  certificate: boolean;
  completedLessons: number;
  totalLessons: number;
  belowAverage: number;
  accessedLessons: number;
  average: number | null;
  canCertify: boolean;
  canImpersonate: boolean;
};

const STATUS: Record<Status, string> = { ACTIVE: "Liberado", PENDING: "Pendente", REVOKED: "Revogado" };
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const columns: Column<Row>[] = [
  { label: "Nome", value: (r) => r.name || "(sem nome)" },
  { label: "E-mail", value: (r) => r.email ?? "" },
  { label: "Telefone", value: (r) => formatPhone(r.phone) ?? "" },
  { label: "Empresa", value: (r) => r.store ?? "" },
  { label: "Situação", value: (r) => STATUS[r.status] },
  { label: "Progresso", value: (r) => `${r.completedLessons} de ${r.totalLessons} aulas${r.belowAverage ? ` (${r.belowAverage} abaixo da média)` : ""}` },
  { label: "Aulas acessadas", value: (r) => `${r.accessedLessons} de ${r.totalLessons}` },
  { label: "Média", value: (r) => (r.average === null ? "-" : r.average.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })) },
  { label: "Data", value: (r) => new Date(r.since).toLocaleDateString("pt-BR") },
  { label: "Último login", value: (r) => (r.lastLoginAt ? new Date(r.lastLoginAt).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "Nunca entrou") },
  { label: "Certificado", value: (r) => (r.certificate ? "Sim" : "Não") },
];

// Pelo texto da coluna; a data usa o valor original.
// E-mail e telefone dividem a mesma célula; o telefone não tem coluna própria.
// Na tela, e-mail e telefone ficam embaixo do nome.
const shown = columns.filter((c) => c.label !== "Telefone" && c.label !== "E-mail" && c.label !== "Último login");

const SORT: Record<string, (r: Row) => string> = { ...Object.fromEntries(columns.map((c) => [c.label, c.value])), Data: (r) => r.since, "Média": (r) => (r.average === null ? "" : r.average.toFixed(2).padStart(5, "0")), Progresso: (r) => String(r.completedLessons).padStart(5, "0"), "Aulas acessadas": (r) => String(r.accessedLessons).padStart(5, "0"), "Último login": (r) => r.lastLoginAt ?? "" };

export function CourseStudents({ courseId, search: fixedSearch, store: fixedStore }: { courseId: string; search?: string; store?: string }) {
  const { data, error, reload, setError } = useLoad<{ course: { id: number; title: string; average: number }; rows: Row[] }>(`/admin/reports/students?courseId=${encodeURIComponent(courseId)}`);
  const [status, setStatus] = useState<"" | Status>("");
  const [certificate, setCertificate] = useState("");
  const [typed, setTyped] = useState("");
  const [typedStore, setTypedStore] = useState("");
  const search = fixedSearch ?? typed;
  const store = fixedStore ?? typedStore;
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(0);
  const [message, setMessage] = useState("");

  // A exportação segue a ordem escolhida na tela.
  const { rows: ordered, sort, setSort } = useSort(data?.rows, SORT, { key: "Nome", dir: "asc" });

  if (!data || !ordered) return error ? <p className="alert" role="alert">{error}</p> : <p className="muted">Carregando...</p>;

  const { course } = data;
  const term = plain(search);
  const rows = ordered.filter((r) => (!status || r.status === status) && (!certificate || r.certificate === (certificate === "yes")) && (!store.trim() || plain(r.store ?? "").includes(plain(store.trim()))) && (!term || plain(`${r.name} ${r.email ?? ""}`).includes(term)));
  const count = (s: Status) => data.rows.filter((r) => r.status === s).length;
  const file = `alunos-${plain(course.title).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;

  function setAccess(r: Row, allow: boolean) {
    if (!allow && !window.confirm(`Revogar o acesso de ${r.name || "este aluno"} ao curso "${course.title}"? A conta e as notas são mantidas, e você pode liberar de novo depois.`)) return;
    void save(r, () => api("/admin/enrollments", allow ? "POST" : "DELETE", { accountId: r.accountId, courseId: course.id }), `Acesso de ${r.name || "aluno"} ${allow ? "liberado" : "revogado"}.`);
  }

  function setIssued(r: Row, issued: boolean) {
    void save(r, () => api("/admin/certificates", "PUT", { accountId: r.accountId, courseId: course.id, issued }), `${r.name || "Aluno"} ${issued ? "marcado como certificado" : "desmarcado como certificado"}.`);
  }

  async function save(r: Row, action: () => Promise<unknown>, done: string) {
    setSaving(r.accountId);
    setMessage("");
    setError("");
    try {
      await action();
      await reload();
      setMessage(done);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(0);
    }
  }

  async function pdf() {
    setBusy(true);
    setError("");
    try {
      const parts = [`${rows.length} aluno(s)`, status && `Situação: ${STATUS[status]}`, certificate && (certificate === "yes" ? "Com certificado" : "Sem certificado"), store && `Empresa: ${store}`, search && `Busca: ${search}`, `Gerado em ${new Date().toLocaleDateString("pt-BR")}`];
      const toned = columns.map((c) => (c.label === "Média" ? { ...c, tone: (r: Row) => toneFor(r.average, course.average) } : c));
      await exportPdf(`${file}.pdf`, `Alunos: ${course.title}`, parts.filter(Boolean).join(" | "), toned, rows);
    } catch {
      setError("Não foi possível gerar o PDF.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {error && <p className="alert" role="alert">{error}</p>}
      {message && <p className="alert ok" role="status">{message}</p>}
      <div className="searchbar list-tools">
        {fixedSearch === undefined && <input type="search" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Nome ou e-mail" aria-label="Buscar aluno no curso" />}
        {fixedStore === undefined && <><input type="search" list="course-stores" value={typedStore} onChange={(e) => setTypedStore(e.target.value)} placeholder="Empresa / loja" aria-label="Filtrar por empresa" /><StoreList id="course-stores" /></>}
        <select value={status} onChange={(e) => setStatus(e.target.value as "" | Status)} aria-label="Situação">
          <option value="">Todas as situações ({data.rows.length})</option>
          {(Object.keys(STATUS) as Status[]).map((s) => <option key={s} value={s}>{STATUS[s]} ({count(s)})</option>)}
        </select>
        <select value={certificate} onChange={(e) => setCertificate(e.target.value)} aria-label="Certificado">
          <option value="">Com e sem certificado</option>
          <option value="yes">Com certificado ({data.rows.filter((r) => r.certificate).length})</option>
          <option value="no">Sem certificado ({data.rows.filter((r) => !r.certificate).length})</option>
        </select>
        <span className="muted" role="status">{rows.length} aluno(s) na lista</span>
        <span className="actions">
          <button className="button small ghost" disabled={!rows.length} onClick={() => exportCsv(`${file}.csv`, columns, rows)}><FiDownload aria-hidden="true" /> CSV</button>
          <button className="button small ghost" disabled={!rows.length || busy} onClick={pdf}><FiDownload aria-hidden="true" /> {busy ? "Gerando..." : "PDF"}</button>
        </span>
      </div>
      {rows.length === 0 ? <p className="muted">Nenhum aluno encontrado neste curso.</p> : (
        <div className="table-wrap">
          <table>
            <thead><tr><SortHeads columns={shown.map((c) => [c.label, c.label === "Data" ? "Data / Último login" : c.label])} sort={sort} onSort={setSort} /><th><span className="sr-only">Ações</span></th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.accountId} className={isStaff(r) ? "is-staff" : undefined}>
                  {shown.map((c, i) => <td key={c.label}>{i === 0 ? <span className="person"><Avatar name={r.name} imageId={r.imageId} /><span><Link to={`/alunos/${r.accountId}`}>{c.value(r)}</Link> <RoleBadge accountTypeId={r.accountTypeId} coordinator={r.coordinator} /><div><EmailLink email={r.email} /></div>{r.phone && <div className="muted"><PhoneLink phone={r.phone} /></div>}</span></span> : c.label === "Certificado" ? (
                    <button type="button" className={`cert-button${r.certificate ? " is-on" : ""}`} aria-pressed={r.certificate} aria-label={`Certificado de ${r.name}`} title={r.certificate ? "Desmarcar certificado" : r.canCertify ? "Marcar como certificado" : "Sem a média do curso"} disabled={saving !== 0 || (!r.certificate && !r.canCertify)} onClick={() => setIssued(r, !r.certificate)}>
                      <FiAward size={16} aria-hidden="true" /> {r.certificate ? "Certificado" : "Certificar"}
                    </button>
                  ) : c.label === "Data" ? <>{c.value(r)}<div className="muted">{r.lastLoginAt ? `Login: ${new Date(r.lastLoginAt).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : "Nunca entrou"}</div></> : c.label === "Média" ? <span className={pill(r.average, course.average)}>{c.value(r)}</span> : c.label === "Progresso" ? <><progress value={r.completedLessons} max={r.totalLessons || 1} aria-label={`Progresso de ${r.name}`} /><div className="muted">{c.value(r)}</div></> : c.value(r)}</td>)}
                  <td>
                    <span className="icon-actions">
                      <Link className="button small ghost" to={`/alunos/${r.accountId}/notas?curso=${course.id}`} title="Ver notas" aria-label={`Ver notas de ${r.name}`}><FiFileText aria-hidden="true" /></Link>
                      {r.canImpersonate && <button type="button" className="button small ghost" onClick={() => impersonate(r.accountId, setError)} title="Entrar como aluno" aria-label={`Entrar como ${r.name}`}><FiLogIn aria-hidden="true" /></button>}
                      {r.status === "ACTIVE"
                        ? <button type="button" className="button small ghost" disabled={saving !== 0} onClick={() => setAccess(r, false)} title="Revogar acesso" aria-label={`Revogar acesso de ${r.name}`}><FiUserX aria-hidden="true" /></button>
                        : <button type="button" className="button small" disabled={saving !== 0} onClick={() => setAccess(r, true)} title="Liberar acesso" aria-label={`Liberar acesso de ${r.name}`}><FiUserCheck aria-hidden="true" /></button>}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
