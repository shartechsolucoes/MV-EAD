import { useState } from "react";
import { FiDownload } from "react-icons/fi";
import { api, API_URL, getToken } from "../api";
import { useLoad } from "../useLoad";
import { useSort, type Sort } from "../useSort";
import { fileSize } from "../files";
import { FileBadge, MaterialUpload } from "./MaterialUpload";

type Material = { id: number; title: string; originalName: string; size: number; lessonId: number | null; active: boolean; createdAt: string };
type ModuleRef = { id: number; title: string; lessons: { id: number; title: string }[] };


function LessonOptions({ modules }: { modules: ModuleRef[] }) {
  return (
    <>
      <option value="">Curso inteiro</option>
      {modules.map((m) => (
        <optgroup key={m.id} label={m.title}>
          {m.lessons.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
        </optgroup>
      ))}
    </>
  );
}

export function CourseMaterials({ courseId, modules }: { courseId: number; modules: ModuleRef[] }) {
  const { data, error, reload, setError } = useLoad<{ materials: Material[] }>(`/admin/courses/${courseId}/materials`);
  const { rows, sort, setSort } = useSort(data?.materials, {
    title: (m) => m.title,
    createdAt: (m) => m.createdAt,
    size: (m) => m.size,
    lesson: (m) => modules.flatMap((x) => x.lessons).find((l) => l.id === m.lessonId)?.title,
  }, { key: "title", dir: "asc" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      await action();
      await reload();
      setMessage(done);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  // O arquivo exige login, por isso não dá para usar um link direto.
  async function download(m: Material) {
    setError("");
    try {
      const res = await fetch(`${API_URL}/admin/materials/${m.id}/file`, { headers: { authorization: `Bearer ${getToken()}` } });
      if (!res.ok) throw new Error("Não foi possível baixar o arquivo.");
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = m.originalName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const patch = (m: Material, body: object, done: string) => run(() => api(`/admin/materials/${m.id}`, "PATCH", body), done);

  return (
    <>
      {error && <p className="alert" role="alert">{error}</p>}
      {message && <p className="alert ok" role="status">{message}</p>}

      <MaterialUpload courseId={courseId} options={<LessonOptions modules={modules} />} onSent={reload} />

      <div className="card">
        <div className="title-row">
          <h2>Materiais enviados{data && ` (${data.materials.length})`}</h2>
          <label className="compact">Ordenar por
            <select value={`${sort.key}:${sort.dir}`} onChange={(e) => { const [key, dir] = e.target.value.split(":"); setSort({ key, dir: dir as Sort["dir"] }); }}>
              <option value="title:asc">Título (A-Z)</option>
              <option value="title:desc">Título (Z-A)</option>
              <option value="createdAt:desc">Mais recentes</option>
              <option value="createdAt:asc">Mais antigos</option>
              <option value="size:desc">Maiores</option>
              <option value="size:asc">Menores</option>
              <option value="lesson:asc">Aula</option>
            </select>
          </label>
        </div>
        {data?.materials.length === 0 && <p className="muted">Nenhum material enviado neste curso.</p>}
        {rows?.map((m) => (
          <form
            className="material-line"
            key={m.id}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void patch(m, { title: f.get("title"), lessonId: Number(f.get("lessonId")) || null }, "Material salvo.");
            }}
          >
            <FileBadge name={m.originalName} />
            <span className="material-name">
              <input name="title" defaultValue={m.title} maxLength={150} aria-label="Título do material" required />
              <small className="muted">{m.originalName}, {fileSize(m.size)}, {new Date(m.createdAt).toLocaleDateString("pt-BR")}{!m.active && " (oculto para os alunos)"}</small>
            </span>
            <select name="lessonId" defaultValue={m.lessonId ?? ""} aria-label="Onde aparece"><LessonOptions modules={modules} /></select>
            <span className="actions">
              <button className="button small" disabled={busy}>Salvar</button>
              <button type="button" className="button small ghost" onClick={() => download(m)}><FiDownload aria-hidden="true" /> Baixar</button>
              <button type="button" className="button small ghost" disabled={busy} onClick={() => patch(m, { active: !m.active }, m.active ? "Material oculto." : "Material visível.")}>{m.active ? "Ocultar" : "Mostrar"}</button>
              <button
                type="button"
                className="button small ghost"
                disabled={busy}
                onClick={() => {
                  if (window.confirm(`Excluir "${m.title}"? O arquivo é apagado e não dá para desfazer.`)) void run(() => api(`/admin/materials/${m.id}`, "DELETE"), "Material excluído.");
                }}
              >
                Excluir
              </button>
            </span>
          </form>
        ))}
      </div>
    </>
  );
}
