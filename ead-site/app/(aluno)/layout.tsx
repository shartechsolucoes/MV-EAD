import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { StudentNav } from "@/components/StudentNav";
import { StudentRail } from "@/components/StudentRail";
import { WelcomeTour } from "@/components/WelcomeTour";
import { logout } from "@/lib/actions";
import { api, load } from "@/lib/api";
import { LOGO_URL } from "@/lib/brand";

// Estrutura baseada no painel do CRM Aqui Agora: barra de "pílulas" no topo e conteúdo em cartões.
export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const { account, impersonatedBy } = await load<{ account: { id: number; name: string; imageId: number | null }; impersonatedBy: string | null }>("/auth/me");
  const inbox = await api<{ unread: number }>("/me/conversations/unread");
  const unread = inbox.ok ? inbox.data.unread : 0;
  // Coordenador/tutor ganha o item "Minha equipe" no menu; os demais recebem 403.
  const team = await api<{ courses: unknown[] }>("/me/team");

  return (
    <div className="app">
      {impersonatedBy && (
        <div className="impersonation" role="status">
          <span>Você ({impersonatedBy}) está vendo a área do aluno como <strong>{account.name}</strong>. O que fizer aqui fica registrado na conta do aluno.</span>
          <form action={logout}>
            <button className="button">Encerrar</button>
          </form>
        </div>
      )}
      <header className="app-top">
        <Link href="/cursos" className="app-brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="brand-logo" src={LOGO_URL} alt="Móveis de Valor" />
          <span className="brand-tag">EAD</span>
        </Link>
        <StudentNav team={team.ok} />
        <div className="pill app-user">
          <Link href="/conta" className="app-user-link" title="Minha conta">
            <span className="avatar">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {account.imageId ? <img src={`/img/${account.imageId}`} alt="" /> : account.name.slice(0, 2).toUpperCase()}
            </span>
            <span className="app-user-text">
              <strong>{account.name}</strong>
              <small>Aluno</small>
            </span>
          </Link>
        </div>
      </header>
      {/* Quem entra "como o aluno" não vê o guia sozinho nem marca como visto. */}
      <WelcomeTour accountId={account.id} auto={!impersonatedBy} />
      <div className="app-body">
        <StudentRail unread={unread} />
        <main className="app-content">
          {children}
          <SiteFooter />
        </main>
      </div>
    </div>
  );
}
