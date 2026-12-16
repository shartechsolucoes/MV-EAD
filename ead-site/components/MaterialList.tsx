import { FiDownload, FiEye, FiFileText } from "react-icons/fi";

export type Material = { id: number; title: string; originalName: string; size: number; lessonId: number | null };

const fileSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`;

/** Arquivos enviados pelo painel: o PDF abre em outra aba, os demais são baixados. */
export function MaterialList({ materials }: { materials: Material[] }) {
  return materials.map((m) => {
    const ext = m.originalName.split(".").pop()?.toUpperCase() ?? "";
    const pdf = ext === "PDF";
    return (
      <a className="material-row" key={m.id} href={`/materiais/${m.id}`} target="_blank" rel="noopener noreferrer">
        <span className="square-tile-icon"><FiFileText size={18} /></span>
        <span className="material-row-text">{m.title}<small>{ext}, {fileSize(m.size)}</small></span>
        <span className="square-tile-download">{pdf ? <><FiEye size={14} /> Ver</> : <><FiDownload size={14} /> Baixar</>}</span>
      </a>
    );
  });
}
