import { useRef, useState, type DragEvent, type FormEvent, type ReactNode } from "react";
import { FiAlertCircle, FiCheck, FiUploadCloud, FiX } from "react-icons/fi";
import { uploadFile } from "../api";
import { fileSize } from "../files";

const MAX_MB = 50;
const EXTENSIONS = ["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "odt", "ods", "odp", "csv", "txt", "jpg", "jpeg", "png", "webp", "zip", "mp3", "mp4"];
const ACCEPT = EXTENSIONS.map((e) => `.${e}`).join(",");

type Item = { key: number; file: File; title: string; status: "waiting" | "sending" | "done" | "error"; progress: number; error: string; invalid: boolean };

const extension = (name: string) => name.split(".").pop()?.toLowerCase() ?? "";
/** Selo com a extensão; a cor indica o tipo de arquivo. */
export function FileBadge({ name }: { name: string }) {
  const ext = extension(name);
  const kind = ext === "pdf" ? "pdf" : /^(doc|odt|txt)/.test(ext) ? "doc" : /^(xls|ods|csv)/.test(ext) ? "sheet" : /^(ppt|odp)/.test(ext) ? "slide" : "other";
  return <span className={`file-badge is-${kind}`} aria-hidden="true">{ext.slice(0, 4).toUpperCase()}</span>;
}

function problem(file: File) {
  if (!EXTENSIONS.includes(extension(file.name))) return "Formato não aceito.";
  if (file.size === 0) return "O arquivo está vazio.";
  if (file.size > MAX_MB * 1024 * 1024) return `Passa de ${MAX_MB} MB.`;
  return "";
}

export function MaterialUpload({ courseId, options, onSent }: { courseId: number; options: ReactNode; onSent: () => Promise<unknown> }) {
  const [items, setItems] = useState<Item[]>([]);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const nextKey = useRef(1);

  const update = (key: number, data: Partial<Item>) => setItems((list) => list.map((i) => (i.key === key ? { ...i, ...data } : i)));
  const pending = items.filter((i) => !i.invalid && i.status !== "done");

  function add(files: FileList) {
    const added = Array.from(files).map((file): Item => {
      const error = problem(file);
      return { key: nextKey.current++, file, title: file.name.replace(/\.[^.]+$/, "").slice(0, 150), status: error ? "error" : "waiting", progress: 0, error, invalid: Boolean(error) };
    });
    // Os já enviados saem da fila quando chega uma nova seleção.
    setItems((list) => [...list.filter((i) => i.status !== "done"), ...added]);
  }

  function drop(e: DragEvent) {
    e.preventDefault();
    setOver(false);
    if (!busy && e.dataTransfer.files.length) add(e.dataTransfer.files);
  }

  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const lessonId = String(new FormData(e.currentTarget).get("lessonId") ?? "");
    setBusy(true);
    try {
      // Um de cada vez: se um falhar, os outros seguem e ele pode ser reenviado.
      for (const item of pending) {
        update(item.key, { status: "sending", progress: 0, error: "" });
        const query = new URLSearchParams({ name: item.file.name, title: item.title.trim(), ...(lessonId ? { lessonId } : {}) });
        try {
          await uploadFile(`/admin/courses/${courseId}/materials?${query}`, item.file, (progress) => update(item.key, { progress }));
          update(item.key, { status: "done", progress: 100 });
        } catch (err) {
          update(item.key, { status: "error", error: (err as Error).message });
        }
      }
      await onSent();
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card form" onSubmit={send}>
      <h2>Enviar material complementar</h2>
      <label
        className={`dropzone${over ? " is-over" : ""}${busy ? " is-busy" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false); }}
        onDrop={drop}
      >
        <input type="file" multiple accept={ACCEPT} disabled={busy} onChange={(e) => { if (e.target.files?.length) add(e.target.files); e.target.value = ""; }} />
        <span className="dropzone-icon"><FiUploadCloud size={26} aria-hidden="true" /></span>
        <strong>{over ? "Solte para adicionar" : <>Arraste os arquivos ou <span>escolha no computador</span></>}</strong>
        <small>PDF, Word, Excel, PowerPoint, imagem, texto, ZIP, MP3 ou MP4. Até {MAX_MB} MB cada.</small>
      </label>

      {items.length > 0 && (
        <ul className="upload-list">
          {items.map((i) => (
            <li key={i.key} className={`is-${i.status}`}>
              <FileBadge name={i.file.name} />
              <div className="upload-info">
                {i.invalid || i.status === "done"
                  ? <strong>{i.invalid ? i.file.name : i.title}</strong>
                  : <input value={i.title} maxLength={150} required disabled={busy} aria-label={`Título de ${i.file.name}`} onChange={(e) => update(i.key, { title: e.target.value })} />}
                <small>{i.file.name}, {fileSize(i.file.size)}</small>
                {i.status === "sending" && <span className="upload-bar" role="progressbar" aria-label={`Envio de ${i.file.name}`} aria-valuenow={i.progress} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${i.progress}%` }} /></span>}
                {i.error && <small className="upload-error" role="alert"><FiAlertCircle aria-hidden="true" /> {i.error}</small>}
              </div>
              {i.status === "done" ? <span className="upload-done"><FiCheck aria-hidden="true" /> Enviado</span>
                : i.status === "sending" ? <span className="muted">{i.progress < 100 ? `${i.progress}%` : "Salvando..."}</span>
                : <button type="button" className="upload-remove" disabled={busy} aria-label={`Remover ${i.file.name}`} title="Remover" onClick={() => setItems((list) => list.filter((x) => x.key !== i.key))}><FiX size={18} /></button>}
            </li>
          ))}
        </ul>
      )}

      {pending.length > 0 && (
        <div className="upload-foot">
          <label className="field">
            <span>Onde aparece</span>
            <select name="lessonId" disabled={busy}>{options}</select>
          </label>
          <button className="button" disabled={busy}>{busy ? "Enviando..." : pending.length === 1 ? "Enviar 1 arquivo" : `Enviar ${pending.length} arquivos`}</button>
        </div>
      )}
    </form>
  );
}
