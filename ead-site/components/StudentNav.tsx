"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FiBookOpen, FiGrid, FiUser, FiUsers } from "react-icons/fi";

const items = [
  { href: "/cursos", label: "Meus cursos", icon: FiBookOpen, also: ["/aulas", "/tentativas"] },
  { href: "/equipe", label: "Minha equipe", icon: FiUsers, also: [], team: true },
  { href: "/catalogo", label: "Catálogo", icon: FiGrid, also: [] },
  { href: "/conta", label: "Minha conta", icon: FiUser, also: [] },
];

// Mensagens, Ajuda, Trocar senha e Sair ficam na barra lateral (StudentRail).
export function StudentNav({ team = false }: { team?: boolean }) {
  const pathname = usePathname();

  return (
    <nav className="pill app-topnav" aria-label="Principal">
      {items.filter((i) => team || !("team" in i)).map(({ href, label, icon: Icon, also }) => {
        // A equipe de um curso fica em /cursos/:id/equipe: acende "Minha equipe", não "Meus cursos".
        const inTeam = pathname.startsWith("/equipe") || pathname.includes("/equipe");
        const active = href === "/equipe" ? inTeam : !inTeam && [href, ...also].some((p) => pathname.startsWith(p));
        return (
          <Link key={href} href={href} className={active ? "is-active" : undefined} aria-current={active ? "page" : undefined}>
            <Icon size={16} />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
