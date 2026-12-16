import { useState, type FormEvent } from "react";
import { api, API_URL } from "../api";

export type Hotsite = {
  domain: string | null;
  summary: string | null;
  ctaLabel: string | null;
  art: string | null;
  imageName: string | null;
  imageFlip: boolean;
  logoName: string | null;
  showPrice: boolean;
  showCertificate: boolean;
};

const ARTS = [
  ["planejados", "Cozinha planejada"],
  ["marceneiro", "Bancada de marcenaria"],
  ["gerente", "Loja e resultados"],
  ["colchao", "Cama e colchões"],
  ["esg", "Árvore e energia limpa"],
];
const SITE_URL = import.meta.env.VITE_SITE_URL ?? "http://localhost:3000";

/** Hotsite do curso. A cor tem salvamento junto, por ficar no próprio curso. */
export function HotsiteForm({ courseId, hotsite, color: savedColor, onSaved }: { courseId: number; hotsite: Hotsite | null; color: string | null; onSaved: () => Promise<unknown> }) {
  const [color, setColor] = useState(savedColor);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);

  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    setNotice(null);
    try {
      await action();
      await onSaved();
      setNotice({ text: done, ok: true });
    } catch (e) {
      setNotice({ text: (e as Error).message, ok: false });
    } finally {
      setBusy(false);
    }
  }

  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    void run(async () => {
      await api(`/admin/courses/${courseId}/hotsite`, "PUT", {
        domain: f.get("domain"),
        summary: f.get("summary"),
        ctaLabel: f.get("ctaLabel"),
        art: f.get("art") || null,
        imageFlip: f.get("imageFlip") === "on",
        showPrice: f.get("showPrice") === "on",
        showCertificate: f.get("showCertificate") === "on",
      });
      await api(`/admin/courses/${courseId}`, "PATCH", { color });
    }, "Hotsite salvo.");
  }

  function upload(kind: "image" | "logo", file: File | undefined) {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return setNotice({ text: "A imagem pode ter no máximo 2 MB.", ok: false });
    void run(() => api(`/admin/courses/${courseId}/hotsite/${kind}`, "PUT", file), "Imagem enviada.");
  }

  const fileField = (kind: "image" | "logo", label: string, name: string | null | undefined, hint: string) => (
    <div className="field">
      <span>{label}</span>
      {name && <img className="hotsite-thumb" src={`${API_URL}/hotsites/${courseId}/${kind}?v=${name}`} alt={`${label} atual`} />}
      <div className="color-field">
        <label className={`button small${busy ? " is-busy" : ""}`}>
          {name ? "Trocar" : "Enviar imagem"}
          <input type="file" hidden accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => { upload(kind, e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        {name && <button type="button" className="button small ghost" disabled={busy} onClick={() => run(() => api(`/admin/courses/${courseId}/hotsite/${kind}`, "DELETE"), "Imagem removida.")}>Remover</button>}
      </div>
      <small className="muted">{hint}</small>
    </div>
  );

  return (
    <form className="card form" onSubmit={save}>
      <div className="hotsite-head">
        <h2>Hotsite</h2>
        <a href={`${SITE_URL}/hotsite/${courseId}`} target="_blank" rel="noopener noreferrer">Ver hotsite</a>
      </div>
      {notice && <p className={notice.ok ? "alert ok" : "alert"} role="status">{notice.text}</p>}
      <label className="field">
        <span>Resumo do topo</span>
        <textarea name="summary" rows={3} maxLength={400} defaultValue={hotsite?.summary ?? ""} />
        <small className="muted">Vazio usa o começo da descrição do curso.</small>
      </label>
      <div className="columns">
        <label className="field">
          <span>Domínio</span>
          <input name="domain" placeholder="exemplo.com.br" defaultValue={hotsite?.domain ?? ""} />
          <small className="muted">Sem http e sem www. O domínio também precisa apontar para o servidor.</small>
        </label>
        <label className="field">
          <span>Texto do botão</span>
          <input name="ctaLabel" maxLength={40} placeholder="Fazer matrícula" defaultValue={hotsite?.ctaLabel ?? ""} />
        </label>
        <label className="field">
          <span>Ilustração</span>
          <select name="art" defaultValue={hotsite?.art ?? ""}>
            <option value="">Foto do curso</option>
            {ARTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </div>
      <div className="columns">
        <div className="field">
          <span>Cor</span>
          <div className="color-field">
            <input type="color" aria-label="Cor do hotsite" value={color ?? "#4152d9"} onChange={(e) => setColor(e.target.value)} />
            <strong>{color ?? "Cor padrão"}</strong>
            {color && <button type="button" className="button small ghost" onClick={() => setColor(null)}>Usar cor padrão</button>}
          </div>
          <small className="muted">Os tons claros e escuros saem desta cor.</small>
        </div>
      </div>
      <div className="columns">
        {fileField("image", "Imagem da hero", hotsite?.imageName, "Aparece no topo, no lugar da ilustração. PNG com fundo transparente fica melhor. Até 2 MB.")}
        {fileField("logo", "Logo do curso", hotsite?.logoName, "Aparece no canto do topo; a da Móveis de Valor vai para o rodapé. Até 2 MB.")}
      </div>
      <label className="check"><input name="imageFlip" type="checkbox" defaultChecked={hotsite?.imageFlip ?? true} /> Espelhar a imagem da hero na tela de cadastro</label>
      <label className="check"><input name="showPrice" type="checkbox" defaultChecked={hotsite?.showPrice ?? false} /> Mostrar o preço do curso</label>
      <label className="check"><input name="showCertificate" type="checkbox" defaultChecked={hotsite?.showCertificate ?? true} /> Mostrar certificado de conclusão</label>
      <button className="button" disabled={busy}>{busy ? "Salvando..." : "Salvar hotsite"}</button>
    </form>
  );
}
