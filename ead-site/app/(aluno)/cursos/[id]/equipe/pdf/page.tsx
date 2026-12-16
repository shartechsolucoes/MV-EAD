import Link from "next/link";
import { FiArrowLeft, FiDownload } from "react-icons/fi";

/** Visualizador do relatório da equipe em PDF, dentro da área do aluno. */
export default async function TeamPdfPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ aluno?: string }> }) {
  const { id } = await params;
  const aluno = Number((await searchParams).aluno);
  // Com ?aluno=id mostra o relatório de um aluno só.
  const one = Number.isInteger(aluno) && aluno > 0;
  const src = `/cursos/${Number(id)}/equipe/relatorio.pdf${one ? `?aluno=${aluno}` : ""}`;

  return (
    <div className="team">
      <div className="team-title">
        <h1>{one ? "Relatório do aluno" : "Relatório da equipe"}</h1>
        <span className="team-actions">
          <Link className="button tour-back" href={`/cursos/${Number(id)}/equipe`}><FiArrowLeft size={15} /> Voltar</Link>
          <a className="button" href={`${src}${one ? "&" : "?"}baixar=1`}><FiDownload size={15} /> Baixar PDF</a>
        </span>
      </div>
      <iframe className="pdf-viewer" src={src} title="Relatório da equipe em PDF" />
    </div>
  );
}
