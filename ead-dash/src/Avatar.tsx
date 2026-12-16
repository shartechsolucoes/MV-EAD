import { useState, type ChangeEvent } from "react";
import { FiCamera, FiTrash2 } from "react-icons/fi";
import { api, API_URL } from "./api";

const initials = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
};

/** Alguns alunos sobrepostos e "+N" com os que faltam para chegar ao total. */
export function AvatarStack({ people, total }: { people: { id: number; name: string; imageId: number | null }[]; total: number }) {
  const rest = total - people.length;
  if (!total) return null;
  return (
    <span className="avatar-stack" title={`${total} ${total === 1 ? "aluno matriculado" : "alunos matriculados"}`}>
      {people.map((p) => <Avatar key={p.id} name={p.name} imageId={p.imageId} />)}
      {rest > 0 && <span className="avatar is-more" aria-hidden="true">+{rest > 99 ? 99 : rest}</span>}
    </span>
  );
}

// Sem foto, ou com o arquivo indisponível, mostra as iniciais.
export function Avatar({ name, imageId, large }: { name: string; imageId: number | null | undefined; large?: boolean }) {
  const [failed, setFailed] = useState<number | null>(null);
  return (
    <span className={`avatar${large ? " is-large" : ""}`} aria-hidden="true">
      {imageId && failed !== imageId
        ? <img src={`${API_URL}/images/${imageId}`} alt="" loading="lazy" onError={() => setFailed(imageId)} />
        : initials(name)}
    </span>
  );
}

export function PhotoEditor({ accountId, name, imageId, onChange }: { accountId: number; name: string; imageId: number | null; onChange: (message: string) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const path = `/admin/accounts/${accountId}/photo`;

  async function run(action: () => Promise<unknown>, message: string) {
    setBusy(true);
    setError("");
    try {
      await action();
      await onChange(message);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return setError("Envie uma imagem JPG, PNG ou WebP.");
    if (file.size > 2 * 1024 * 1024) return setError("A imagem pode ter no máximo 2 MB.");
    void run(() => api(path, "PUT", file), "Foto salva.");
  }

  return (
    <div className="card photo-editor">
      <Avatar name={name} imageId={imageId} large />
      <div>
        <div className="actions">
          <label className="button small">
            <FiCamera aria-hidden="true" /> {busy ? "Enviando..." : imageId ? "Trocar foto" : "Enviar foto"}
            <input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={pick} />
          </label>
          {imageId && (
            <button type="button" className="button small ghost" disabled={busy} onClick={() => window.confirm("Remover a foto desta conta?") && void run(() => api(path, "DELETE"), "Foto removida.")}>
              <FiTrash2 aria-hidden="true" /> Remover
            </button>
          )}
        </div>
        <p className="muted">JPG, PNG ou WebP de até 2 MB.</p>
        {error && <p className="alert" role="alert">{error}</p>}
      </div>
    </div>
  );
}
