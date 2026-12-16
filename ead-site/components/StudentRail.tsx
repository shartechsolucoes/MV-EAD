"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FiHeadphones, FiHelpCircle, FiLock, FiLogOut, FiMessageCircle } from "react-icons/fi";
import { logout } from "@/lib/actions";

// E-mail de atendimento, o mesmo das informações da tela inicial.
const SUPPORT_EMAIL = "curso@moveisdevalor.com.br";

const items = [
  { href: "/mensagens", label: "Mensagens", icon: FiMessageCircle },
  { href: "/ajuda", label: "Ajuda", icon: FiHelpCircle },
  { href: "/conta#senha", label: "Trocar senha", icon: FiLock },
];

/** Barra lateral de ícones (referência enviada pelo usuário): atalhos e saída. */
export function StudentRail({ unread = 0 }: { unread?: number }) {
  const pathname = usePathname();

  return (
    <nav className="rail" aria-label="Atalhos">
      <div className="rail-group">
        {items.map(({ href, label, icon: Icon }) => {
          const active = !href.includes("#") && pathname.startsWith(href);
          return (
            <Link key={href} href={href} className={active ? "rail-btn is-active" : "rail-btn"} aria-label={label} data-label={label} aria-current={active ? "page" : undefined}>
              <Icon size={20} />
              {href === "/mensagens" && unread > 0 && <span className="rail-badge" aria-label={`${unread} não lidas`}>{unread}</span>}
            </Link>
          );
        })}
        <a href={`mailto:${SUPPORT_EMAIL}`} className="rail-btn" aria-label="Suporte por e-mail" data-label="Suporte">
          <FiHeadphones size={20} />
        </a>
      </div>
      <form action={logout} className="rail-group">
        <button className="rail-btn" aria-label="Sair" data-label="Sair"><FiLogOut size={20} /></button>
      </form>
    </nav>
  );
}
