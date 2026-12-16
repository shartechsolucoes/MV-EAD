"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { FiX } from "react-icons/fi";

/** Botão pequeno na linha do aluno (Minha equipe) que abre uma janela. */
export function RowDialog({ button, label, title, children }: { button: ReactNode; label: string; title: string; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  // A janela vai para o <body>: dentro do resumo da linha, cada clique nela abriria e fecharia o detalhe.
  const [body, setBody] = useState<HTMLElement | null>(null);
  useEffect(() => setBody(document.body), []);

  return (
    <>
      <button
        type="button"
        className="team-key"
        title={label}
        aria-label={label}
        // Está dentro do resumo da linha: não deixa o clique abrir ou fechar o detalhe.
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); dialog.current?.showModal(); }}
      >
        {button}
      </button>
      {body && createPortal(
        <dialog ref={dialog} className="team-dialog" aria-label={label}>
          <div className="team-dialog-head">
            <h2>{title}</h2>
            <button type="button" className="team-dialog-close" aria-label="Fechar" onClick={() => dialog.current?.close()}><FiX size={18} /></button>
          </div>
          {children}
        </dialog>,
        body,
      )}
    </>
  );
}
