import Link from "next/link";
import { notFound } from "next/navigation";
import { FiBookOpen } from "react-icons/fi";
import { api } from "@/lib/api";

type Team = { company: { name: string }; courses: { id: number; title: string; students: number }[] };

/** Entrada do coordenador: cursos em que a equipe dele tem acesso. */
export default async function TeamHome() {
  const result = await api<Team>("/me/team");
  if (!result.ok) notFound();
  const { company, courses } = result.data;

  return (
    <div className="team">
      <h1>Minha equipe</h1>
      <p className="muted">Acompanhe os alunos de <strong>{company.name}</strong>. Escolha o curso.</p>
      {courses.length === 0 && <p className="card muted">Nenhum aluno da sua empresa tem acesso a cursos ainda.</p>}
      <div className="team-list">
        {courses.map((c) => (
          <Link key={c.id} href={`/cursos/${c.id}/equipe`} className="material-row">
            <span className="square-tile-icon"><FiBookOpen size={18} /></span>
            <span className="material-row-text">{c.title}<small>{c.students} aluno(s) da sua empresa</small></span>
            <span className="square-tile-download">Acompanhar</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
