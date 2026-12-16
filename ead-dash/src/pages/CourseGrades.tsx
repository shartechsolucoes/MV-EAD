import { useState } from "react";
import { formatPhone } from "../phone";
import { Link } from "react-router-dom";
import { FiDownload, FiEye } from "react-icons/fi";
import { Avatar } from "../Avatar";
import { EmailLink } from "../Contact";
import { exportCsv, exportPdf, type Column } from "../export";
import { StoreList } from "../ProfileFields";
import { SortHeads } from "../SortTh";
import { useLoad } from "../useLoad";
import { useSort } from "../useSort";
import { RulesCard } from "./RulesCard";
import { bestOf, cell, grade, pill, place, plain, ruleList, toneFor, type Report, type Student } from "./grades";

export function CourseGrades({ courseId }: { courseId: number }) {
  const { data, error, setError } = useLoad<Report>(`/admin/reports/course-grades?courseId=${courseId}`);
  const [store, setStore] = useState("");
  const [search, setSearch] = useState("");
  const [situation, setSituation] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState("");

  const total = data?.lessons.length ?? 0;
  const required = data?.course.average ?? 0;
  const situationOf = (s: Student) =>
    s.done === 0 ? "Não iniciou" : s.done < total ? "Em andamento" : required === 0 ? "Concluiu" : (s.average ?? 0) >= required ? "Na média" : "Abaixo da média";

  const { rows: ordered, sort, setSort } = useSort(data?.students, {
    name: (s) => s.name,
    email: (s) => s.email,
    done: (s) => s.completedLessons,
    accessed: (s) => s.accessed.length,
    doneAverage: (s) => s.doneAverage,
    average: (s) => s.average,
    situation: situationOf,
  }, { key: "name", dir: "asc" });

  if (!data || !ordered) return error ? <p className="alert" role="alert">{error}</p> : <p className="muted">Carregando...</p>;

  const term = plain(search);
  const rows = ordered.filter((s) => (!situation || situationOf(s) === situation) && (!store.trim() || plain(s.store ?? "").includes(plain(store.trim()))) && (!term || plain(`${s.name} ${s.email ?? ""}`).includes(term)));
  const situations = [...new Set(data.students.map(situationOf))].sort();
  const file = `notas-${plain(data.course.title).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;

  const person: Column<Student>[] = [
    { label: "CPF", value: (s) => s.cpf ?? "" },
    { label: "Telefone", value: (s) => formatPhone(s.phone) ?? "" },
    { label: "Empresa", value: (s) => s.store ?? "" },
    { label: "Cidade/UF", value: place },
  ];
  const columns: Column<Student>[] = [
    { label: "Aluno", value: (s) => s.name || "(sem nome)" },
    { label: "E-mail", value: (s) => s.email ?? "" },
    ...person,
    { label: "Aulas concluídas", value: (s) => `${s.completedLessons} de ${data.allLessons.length}${s.belowAverage ? ` (${s.belowAverage} abaixo da média)` : ""}` },
    { label: "Aulas acessadas", value: (s) => `${s.accessed.length} de ${data.allLessons.length}` },
    { label: "Média das feitas", value: (s) => grade(s.doneAverage), tone: (s) => toneFor(s.doneAverage, required) },
    { label: "Média do curso", value: (s) => grade(s.average), tone: (s) => toneFor(s.average, required) },
    { label: "Situação", value: situationOf },
  ];
  // CSV e PDF levam também uma coluna por aula.
  const perLesson: Column<Student>[] = data.allLessons.map((l) => ({ label: `${l.module}: ${l.title}`, value: (s) => cell(s, l) }));
  const noAssessment = data.allLessons.length - total;

  function closePreview() {
    URL.revokeObjectURL(preview);
    setPreview("");
  }

  async function pdf(show?: (url: string) => void) {
    setBusy(true);
    setError("");
    try {
      const parts = [`${rows.length} aluno(s)`, situation, store && `Empresa: ${store}`, search && `Busca: ${search}`, `Gerado em ${new Date().toLocaleDateString("pt-BR")}`];
      const info = parts.filter(Boolean).join(" | ");
      // As aulas viram números nas colunas; os nomes vão na legenda, na última página.
      // Nota abaixo da mínima da aula sai em vermelho.
      const numbered = data!.allLessons.map((lesson, i) => {
        const below = (s: Student) => {
          const best = bestOf(s, lesson.id);
          return best !== null && best !== undefined && best < lesson.passingGrade ? ("bad" as const) : ("" as const);
        };
        return { label: String(i + 1), value: (s: Student) => cell(s, lesson) || "-", tone: below };
      });
      // No PDF, rótulos e valores curtos para cada aluno caber em uma linha.
      const total_ = data!.allLessons.length;
      const compact: Column<Student>[] = [
        columns[0],
        { label: "Aulas feitas", value: (s) => `${s.completedLessons}/${total_}${s.belowAverage ? `
${s.belowAverage} abaixo` : ""}` },
        { label: "Aulas vistas", value: (s) => `${s.accessed.length}/${total_}` },
        { label: "Média feitas", value: (s) => grade(s.doneAverage) || "-", tone: (s) => toneFor(s.doneAverage, required) },
        { label: "Média curso", value: (s) => grade(s.average) || "-", tone: (s) => toneFor(s.average, required) },
        { label: "Situação", value: situationOf },
      ];
      const legend = data!.allLessons.map((l, i) => [String(i + 1), l.module, l.hasAssessment ? l.title : `${l.title} (S/A: sem avaliação)`]);
      await exportPdf(`${file}.pdf`, data!.course.title, noAssessment > 0 ? `${info} | S/A: sem avaliação` : info, [...compact, ...numbered], rows, { legend, large: true }, show, [...ruleList(data!), "Notas em vermelho na tabela: abaixo da mínima da aula."]);
    } catch {
      setError("Não foi possível gerar o PDF.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {error && <p className="alert" role="alert">{error}</p>}
      <div className="searchbar list-tools">
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nome ou e-mail" aria-label="Buscar aluno" />
        <input type="search" list="grade-stores" value={store} onChange={(e) => setStore(e.target.value)} placeholder="Empresa / loja" aria-label="Filtrar por empresa" />
        <StoreList id="grade-stores" />
        <select value={situation} onChange={(e) => setSituation(e.target.value)} aria-label="Situação">
          <option value="">Todas as situações ({data.students.length})</option>
          {situations.map((s) => <option key={s} value={s}>{s} ({data.students.filter((x) => situationOf(x) === s).length})</option>)}
        </select>
        <span className="muted" role="status">{rows.length} aluno(s)</span>
        <span className="actions">
          <button className="button small ghost" disabled={!rows.length || busy} onClick={() => pdf(setPreview)}><FiEye aria-hidden="true" /> Visualizar</button>
          <button className="button small ghost" disabled={!rows.length} onClick={() => exportCsv(`${file}.csv`, [...columns, ...perLesson], rows)}><FiDownload aria-hidden="true" /> CSV</button>
          <button className="button small ghost" disabled={!rows.length || busy} onClick={() => pdf()}><FiDownload aria-hidden="true" /> {busy ? "Gerando..." : "PDF"}</button>
        </span>
      </div>
      {preview && (
        <div role="dialog" aria-modal="true" aria-label="Pré-visualização do relatório" style={{ position: "fixed", inset: 0, zIndex: 50, background: "rgba(0,0,0,.6)", padding: 24, display: "flex", flexDirection: "column", gap: 8 }}>
          <span className="actions">
            <button type="button" className="button small" onClick={() => pdf()}><FiDownload aria-hidden="true" /> Baixar PDF</button>
            <button type="button" className="button small ghost" style={{ background: "#fff" }} onClick={closePreview}>Fechar</button>
          </span>
          <iframe src={preview} title="Pré-visualização do PDF" style={{ flex: 1, border: 0, borderRadius: 8, background: "#fff" }} />
        </div>
      )}
      <RulesCard report={data} />
      {total === 0 && <p className="muted">Este curso não tem avaliações ativas.</p>}
      {rows.length === 0 ? <p className="muted">Nenhum aluno encontrado.</p> : (
        <div className="table-wrap">
          <table>
            <thead><tr><SortHeads columns={[["name", "Aluno"], ["done", "Aulas concluídas"], ["accessed", "Aulas acessadas"], ["doneAverage", "Média das feitas"], ["average", "Média do curso"], ["situation", "Situação"]]} sort={sort} onSort={setSort} /><th><span className="sr-only">Notas</span></th></tr></thead>
            <tbody>
              {rows.map((s) => {
                const state = situationOf(s);
                return (
                  <tr key={s.accountId}>
                    <td><span className="person"><Avatar name={s.name} imageId={s.imageId} /><span><Link to={`/alunos/${s.accountId}`}>{s.name || "(sem nome)"}</Link>{!s.active && <span className="muted"> (acesso revogado)</span>}<div><EmailLink email={s.email} /></div></span></span></td>
                    <td>{s.completedLessons} de {data.allLessons.length}{s.belowAverage > 0 && <div className="muted">{s.belowAverage} abaixo da média</div>}</td>
                    <td>{s.accessed.length} de {data.allLessons.length}</td>
                    <td><span className={pill(s.doneAverage, required)}>{grade(s.doneAverage) || "-"}</span></td>
                    <td><span className={pill(s.average, required)}>{grade(s.average) || "-"}</span></td>
                    <td><span className={`grade-pill${state === "Na média" || state === "Concluiu" ? " is-ok" : state === "Abaixo da média" ? " is-bad" : ""}`}>{state}</span></td>
                    <td><Link className="button small ghost" to={`/alunos/${s.accountId}/notas?curso=${courseId}`}>Notas</Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
