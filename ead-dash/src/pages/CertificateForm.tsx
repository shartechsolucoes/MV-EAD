import { useEffect, useState } from "react";
import { FiImage } from "react-icons/fi";
import { api, API_URL, getToken } from "../api";
import { useLoad } from "../useLoad";

type Template = {
  enabled: boolean;
  title: string;
  intro: string;
  body: string;
  color: string;
  sign1Name: string | null;
  sign1Role: string | null;
  sign2Name: string | null;
  sign2Role: string | null;
};
type Kind = "background" | "logo" | "sign1" | "sign2";
type Loaded = { template: Template; files: Record<Kind, boolean>; workload: string; issued: number };

const MAX_MB = 5;

export function CertificateForm({ courseId }: { courseId: number }) {
  const { data, error, reload } = useLoad<Loaded>(`/admin/courses/${courseId}/certificate`);
  if (!data) return error ? <p className="alert" role="alert">{error}</p> : <p className="muted">Carregando...</p>;
  return <Editor courseId={courseId} data={data} reload={reload} />;
}

function Editor({ courseId, data, reload }: { courseId: number; data: Loaded; reload: () => Promise<unknown> }) {
  const [form, setForm] = useState(data.template);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);
  const [preview, setPreview] = useState("");
  const [previewError, setPreviewError] = useState("");
  const set = (change: Partial<Template>) => setForm((f) => ({ ...f, ...change }));
  const base = `/admin/courses/${courseId}/certificate`;

  // A prévia é o próprio PDF que o aluno baixa, refeito logo depois de parar de digitar.
  useEffect(() => {
    const abort = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`${API_URL}/admin/courses/${courseId}/certificate/preview`, {
          method: "POST",
          signal: abort.signal,
          headers: { "content-type": "application/json", authorization: `Bearer ${getToken()}` },
          body: JSON.stringify(form),
        });
        if (!res.ok) throw new Error();
        const url = URL.createObjectURL(new Blob([await res.blob()], { type: "application/pdf" }));
        if (abort.signal.aborted) return URL.revokeObjectURL(url);
        setPreviewError("");
        setPreview(url);
      } catch {
        if (!abort.signal.aborted) setPreviewError("Não foi possível montar a prévia. Confira se o título e o texto estão preenchidos.");
      }
    }, 600);
    return () => { clearTimeout(timer); abort.abort(); };
  }, [form, data, courseId]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    setNotice(null);
    try {
      await action();
      await reload();
      setNotice({ text: done, ok: true });
    } catch (e) {
      setNotice({ text: (e as Error).message, ok: false });
    } finally {
      setBusy(false);
    }
  }

  function upload(kind: Kind, file: File | undefined) {
    if (!file) return;
    if (!/^image\/(jpeg|png)$/.test(file.type)) return setNotice({ text: "Envie uma imagem JPG ou PNG.", ok: false });
    if (file.size > MAX_MB * 1024 * 1024) return setNotice({ text: `A imagem pode ter no máximo ${MAX_MB} MB.`, ok: false });
    void run(() => api(`${base}/${kind}`, "PUT", file), "Imagem salva.");
  }

  const picture = (kind: Kind, label: string, hint: string) => (
    <div className="cert-image">
      <span className="cert-image-icon"><FiImage size={18} aria-hidden="true" /></span>
      <span className="cert-image-text"><strong>{label}</strong><small>{data.files[kind] ? "Imagem enviada" : hint}</small></span>
      <label className={`button small${data.files[kind] ? " ghost" : ""}${busy ? " is-busy" : ""}`}>
        {data.files[kind] ? "Trocar" : "Enviar"}
        <input type="file" hidden accept="image/jpeg,image/png" disabled={busy} onChange={(e) => { upload(kind, e.target.files?.[0]); e.target.value = ""; }} />
      </label>
      {data.files[kind] && <button type="button" className="button small ghost" disabled={busy} onClick={() => run(() => api(`${base}/${kind}`, "DELETE"), "Imagem removida.")}>Remover</button>}
    </div>
  );
  const signature = (n: 1 | 2) => (
    <div className="columns">
      <label className="field"><span>Nome na assinatura {n}</span><input maxLength={80} value={form[`sign${n}Name`] ?? ""} onChange={(e) => set({ [`sign${n}Name`]: e.target.value })} /></label>
      <label className="field"><span>Cargo na assinatura {n}</span><input maxLength={80} value={form[`sign${n}Role`] ?? ""} onChange={(e) => set({ [`sign${n}Role`]: e.target.value })} /></label>
    </div>
  );

  return (
    <div className="cert-editor">
      <form className="card form" onSubmit={(e) => { e.preventDefault(); void run(() => api(base, "PUT", form), "Certificado salvo."); }}>
        <h2>Certificado</h2>
        {notice && <p className={notice.ok ? "alert ok" : "alert"} role="status">{notice.text}</p>}
        <label className="check cert-enable">
          <input type="checkbox" checked={form.enabled} onChange={(e) => set({ enabled: e.target.checked })} />
          <span><strong>Liberar para os alunos baixarem</strong><small>Vale para os {data.issued} aluno(s) marcados como certificados neste curso.</small></span>
        </label>
        <label className="field"><span>Título</span><input maxLength={80} required value={form.title} onChange={(e) => set({ title: e.target.value })} /></label>
        <label className="field"><span>Texto antes do nome</span><input maxLength={160} value={form.intro} onChange={(e) => set({ intro: e.target.value })} /></label>
        <label className="field">
          <span>Texto depois do nome</span>
          <textarea rows={4} maxLength={500} required value={form.body} onChange={(e) => set({ body: e.target.value })} />
          <small className="muted">Use {"{curso}"} para o nome do curso e {"{aluno}"} para o nome do aluno. Cabem umas quatro linhas.</small>
        </label>
        <label className="field"><span>Cor</span><input type="color" value={form.color} onChange={(e) => set({ color: e.target.value })} /></label>
        <small className="muted">{data.workload ? `Carga horária: ${data.workload}.` : "A carga horária está vazia, por isso não aparece. Preencha na aba Dados."} A data é a do dia em que o aluno foi marcado como certificado.</small>
        {signature(1)}
        {signature(2)}
        <button className="button" disabled={busy}>{busy ? "Aguarde..." : "Salvar certificado"}</button>

        <div className="cert-images">
          <h2>Imagens</h2>
          <p className="muted">JPG ou PNG, até {MAX_MB} MB. São salvas assim que você escolhe o arquivo.</p>
          {picture("background", "Fundo", "Arte completa A4 deitada (proporção 297 x 210). Sem ela, usa a moldura na cor escolhida.")}
          {picture("logo", "Logo", "Sem ela, usa a logo do hotsite.")}
          {picture("sign1", "Assinatura 1", "PNG transparente fica melhor.")}
          {picture("sign2", "Assinatura 2", "PNG transparente fica melhor.")}
        </div>
      </form>
      <section className="cert-preview" aria-label="Prévia do certificado">
        <h2>Prévia</h2>
        {previewError && <p className="alert" role="alert">{previewError}</p>}
        {preview ? <iframe title="Prévia do certificado" src={`${preview}#toolbar=0&navpanes=0&view=Fit`} /> : !previewError && <p className="muted">Montando a prévia...</p>}
        {preview && <a href={preview} target="_blank" rel="noopener noreferrer">Abrir em tamanho real</a>}
      </section>
    </div>
  );
}
