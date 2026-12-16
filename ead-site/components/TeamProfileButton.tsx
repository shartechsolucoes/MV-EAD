"use client";

import Link from "next/link";
import { FiUser } from "react-icons/fi";
import { RowDialog } from "@/components/RowDialog";

export type TeamProfile = {
  email: string | null;
  cell: string | null;
  phone: string | null;
  city: string | null;
  state: string | null;
  createdAt: string;
  courses: { id: number; title: string }[];
};

const day = (v: string | null) => (v ? new Date(v).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "Nunca");

/** Perfil do aluno da equipe (só leitura), numa janela. */
export function TeamProfileButton({ name, imageId, lastLoginAt, profile }: { name: string; imageId: number | null; lastLoginAt: string | null; profile: TeamProfile }) {
  const rows: [string, React.ReactNode][] = [
    ["E-mail", profile.email && <a href={`mailto:${profile.email}`}>{profile.email}</a>],
    ["Celular", profile.cell],
    ["Telefone", profile.phone],
    ["Cidade", [profile.city, profile.state].filter(Boolean).join(" / ")],
    ["Cadastro", day(profile.createdAt)],
    ["Último acesso", day(lastLoginAt)],
  ];

  return (
    <RowDialog button={<><FiUser size={15} /> Perfil</>} label={`Ver o perfil de ${name}`} title="Perfil do aluno">
      <div className="team-profile-head">
        <span className="avatar team-profile-avatar">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {imageId ? <img src={`/img/${imageId}`} alt="" /> : name.slice(0, 2).toUpperCase()}
        </span>
        <strong>{name}</strong>
      </div>
      <dl className="team-profile">
        {rows.map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value || <span className="muted">Não informado</span>}</dd></div>
        ))}
      </dl>
      <h3 className="team-profile-sub">Cursos liberados</h3>
      {profile.courses.length ? (
        <ul className="team-profile-courses">
          {profile.courses.map((c) => <li key={c.id}><Link href={`/cursos/${c.id}/equipe`}>{c.title}</Link></li>)}
        </ul>
      ) : <p className="muted">Nenhum curso liberado.</p>}
    </RowDialog>
  );
}
