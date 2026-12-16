"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { FiDownload, FiExternalLink, FiEye, FiFileText, FiX } from "react-icons/fi";

/** Card do material: o PDF abre no lugar do vídeo; outros formatos (ex.: .ppt) seguem para download. */
export const MATERIAL_SLOT_ID = "material-slot";

export function MaterialViewer({ url }: { url: string }) {
  // Os arquivos do site antigo ainda estão em http; em https o navegador bloquearia dentro da página.
  const src = url.trim().replace(/^http:\/\//i, "https://");
  const isPdf = /\.pdf($|[?#])/i.test(src);
  const [open, setOpen] = useState(false);

  const [slot, setSlot] = useState<HTMLElement | null>(null);

  useEffect(() => setSlot(document.getElementById(MATERIAL_SLOT_ID)), []);
  // Com o material aberto, o vídeo some e o PDF ocupa o lugar dele.
  useEffect(() => {
    const stage = document.getElementById(MATERIAL_SLOT_ID)?.parentElement;
    stage?.classList.toggle("is-material-open", open);
    if (open) stage?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [open]);

  if (!isPdf) {
    return (
      <a className="material-row" href={src} target="_blank" rel="noopener noreferrer">
        <span className="square-tile-icon"><FiFileText size={18} /></span>
        <span className="material-row-text">Material complementar
        <small>Disponível</small></span>
        <span className="square-tile-download"><FiDownload size={14} /> Baixar material</span>
      </a>
    );
  }

  return (
    <>
      <button
        type="button"
        className="material-row"
        onClick={() => {
          // No celular o PDF embutido costuma falhar: abre direto em outra aba.
          if (window.matchMedia("(max-width: 760px), (pointer: coarse)").matches) window.open(src, "_blank", "noopener");
          else setOpen((v) => !v);
        }}
      >
        <span className="square-tile-icon"><FiFileText size={18} /></span>
        <span className="material-row-text">Material complementar
        <small>PDF</small></span>
        <span className="square-tile-download"><FiEye size={14} /> {open ? "Fechar material" : "Ver material"}</span>
      </button>

      {open && slot && createPortal(
        <section className="material-inline" aria-label="Material complementar">
          <div className="viewer-head">
            <strong><FiFileText size={16} /> Material complementar</strong>
            <div className="viewer-actions">
              <a className="button ghost" href={src} target="_blank" rel="noopener noreferrer"><FiExternalLink size={14} /> Abrir em nova aba</a>
              <a className="button ghost" href={src} download><FiDownload size={14} /> Baixar</a>
              <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label="Fechar material" title="Fechar"><FiX size={16} /></button>
            </div>
          </div>
          <iframe className="viewer-frame" src={src} title="Material complementar" />
        </section>,
        slot,
      )}
    </>
  );
}
