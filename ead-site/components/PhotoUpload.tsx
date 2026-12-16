"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { FiCamera, FiTrash2 } from "react-icons/fi";
import { removePhoto, uploadPhoto, type FormState } from "@/lib/actions";

/** Foto do perfil: clicar na foto troca (o envio sai ao escolher o arquivo); a lixeira remove. */
export function PhotoUpload({ imageId, initials }: { imageId: number | null; initials: string }) {
  const [state, formAction, pending] = useActionState(uploadPhoto, {});
  const [removed, setRemoved] = useState<FormState>({});
  const [removing, startRemove] = useTransition();
  const [preview, setPreview] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const busy = pending || removing;
  const src = preview ?? (imageId ? `/img/${imageId}` : null);
  const feedback = removed.error || removed.message ? removed : state;
  const label = imageId ? "Trocar foto (JPG, PNG ou WebP, até 2 MB)" : "Enviar foto (JPG, PNG ou WebP, até 2 MB)";

  return (
    <div className="photo">
      <div className="photo-frame">
        <form ref={form} action={formAction} className="photo-form">
          <label className={`photo-avatar${busy ? " is-busy" : ""}`} title={label}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {src ? <img src={src} alt="Sua foto" /> : <span>{initials}</span>}
            <span className="photo-overlay">{busy ? "Enviando..." : <><FiCamera size={18} /> {imageId ? "Trocar" : "Enviar"}</>}</span>
            <input
              type="file"
              name="photo"
              accept="image/jpeg,image/png,image/webp"
              aria-label={label}
              className="sr-only"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setRemoved({});
                setPreview(URL.createObjectURL(file));
                form.current?.requestSubmit();
              }}
            />
          </label>
        </form>
        <span className="photo-badge" aria-hidden="true"><FiCamera size={14} /></span>
        {imageId && (
          <button
            type="button"
            className="photo-remove"
            title="Remover foto"
            aria-label="Remover foto"
            disabled={busy}
            onClick={() => startRemove(async () => { setPreview(null); setRemoved(await removePhoto()); })}
          >
            <FiTrash2 size={13} />
          </button>
        )}
      </div>
      {feedback.error && <p className="alert alert-error photo-feedback" role="alert">{feedback.error}</p>}
      {feedback.message && <p className="alert alert-success photo-feedback" role="status">{feedback.message}</p>}
    </div>
  );
}
