import Link from "next/link";
import { FiAward, FiBookOpen, FiCalendar, FiCheckCircle, FiChevronRight, FiInfo, FiMessageCircle, FiPlayCircle, FiPlus } from "react-icons/fi";
import { CourseCard } from "@/components/CourseCard";
import { RichText } from "@/components/RichText";
import { load } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import type { InboxConversation } from "@/components/InboxList";

const INFO_PAGE_ID = 5;

type Course = { id: number; title: string; workload: string; imageId: number | null };
type Progress = { progress: number; completedLessons: number; totalLessons: number; belowAverage: number; resumeLessonId: number | null; started: boolean };

export const metadata = { title: "Meus cursos | EAD Móveis de Valor" };

export default async function CoursesPage() {
  const [me, mine, info, certs, inbox] = await Promise.all([
    load<{ account: { name: string } }>("/auth/me"),
    load<{ courses: Course[] }>("/me/courses"),
    load<{ page: { title: string; content: string | null } }>(`/pages/${INFO_PAGE_ID}`),
    load<{ certificates: unknown[] }>("/me/certificates"),
    load<{ conversations: InboxConversation[] }>("/me/conversations"),
  ]);
  const conversations = inbox.conversations.slice(0, 5);
  const unread = inbox.conversations.filter((c) => c.unread).length;
  const status = (c: InboxConversation) =>
    c.status === "CLOSED" ? { text: "Encerrada", tone: "is-muted" }
      : c.unread ? { text: "Nova resposta", tone: "is-new" }
        : c.lastFromStaff ? { text: "Respondida", tone: "is-ok" }
          : { text: "Aguardando", tone: "is-wait" };
  const progress = await Promise.all(
    mine.courses.map((c) => load<Progress>(`/courses/${c.id}/progress`).catch(() => null)),
  );

  // Resumo de todos os cursos para o painel de progresso.
  const done = progress.reduce((sum, p) => sum + (p?.completedLessons ?? 0), 0);
  const total = progress.reduce((sum, p) => sum + (p?.totalLessons ?? 0), 0);
  const percent = total ? Math.round((done / total) * 100) : 0;
  const inProgress = progress.filter((p) => p?.started && p.progress < 100).length;
  const today = new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });

  const tiles = [
    { icon: FiBookOpen, label: "Cursos liberados", value: String(mine.courses.length) },
    { icon: FiCheckCircle, label: "Aulas concluídas", value: String(done), of: total },
    { icon: FiPlayCircle, label: "Em andamento", value: String(inProgress), of: mine.courses.length },
    { icon: FiAward, label: "Certificados", value: String(certs.certificates.length) },
  ];

  return (
    <>
      <header className="page-head">
        <div>
          <h1 className="page-title">Olá, {me.account.name.split(" ")[0]}!</h1>
          <p className="page-sub">Bons estudos. Continue de onde parou nos seus cursos.</p>
        </div>
        <p className="page-meta"><FiCalendar size={14} /> <span>{today}</span></p>
      </header>

      {info.page.content && (
        <section className="highlight" aria-label={info.page.title}>
          <div className="highlight-head">
            <span className="highlight-icon"><FiInfo size={18} /></span>
            <h2>{info.page.title}</h2>
          </div>
          <RichText html={info.page.content} />
        </section>
      )}
      <div className="dash-row">
        <section className="panel">
          <div className="panel-head">
            <h2>Seu progresso</h2>
            <span className="panel-chip">Todos os cursos</span>
          </div>

          <div className="total-progress">
            <span className="total-progress-label">Progresso total</span>
            <div className="total-progress-track">
              <span className="total-progress-fill" style={{ width: `${percent}%` }} />
              <span className="total-progress-pin" style={{ left: `clamp(20px, ${percent}%, calc(100% - 20px))` }}>{percent}%</span>
            </div>
            <div className="total-progress-scale"><span>0%</span><span>50%</span><span>100%</span></div>
          </div>

          <div className="mini-tiles">
            {tiles.map(({ icon: Icon, label, value, of }) => (
              <div key={label} className="mini-tile">
                <span className="mini-tile-icon"><Icon size={18} /></span>
                <span className="mini-tile-label">{label}</span>
                <strong className="mini-tile-value">{value}{of !== undefined && <small> / {of}</small>}</strong>
              </div>
            ))}
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>Mensagens {unread > 0 && <span className="panel-count">{unread}</span>}</h2>
            <Link href="/mensagens/nova" className="panel-link"><FiPlus size={15} /> Nova</Link>
          </div>
          {conversations.length === 0 ? (
            <div className="panel-empty">
              <p className="muted">Nenhuma conversa ainda. Fale com a equipe sobre cursos, aulas ou certificados.</p>
              <Link href="/mensagens/nova" className="button accent">Enviar mensagem</Link>
            </div>
          ) : (
            <ul className="msg-list">
              {conversations.map((c) => {
                const st = status(c);
                return (
                  <li key={c.id}>
                    <Link href={`/mensagens/${c.id}`} className="msg-row">
                      <span className="msg-icon"><FiMessageCircle size={16} /></span>
                      <span className="msg-text">
                        <strong>{c.subject}</strong>
                        <small>{c.course?.title ?? "Geral"} · {timeAgo(c.lastMessageAt)}</small>
                      </span>
                      <span className={`msg-status ${st.tone}`}>{st.text}</span>
                      <FiChevronRight className="msg-go" size={16} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          {inbox.conversations.length > conversations.length && <Link href="/mensagens" className="panel-more">Ver todas as mensagens</Link>}
        </section>
      </div>

      <h2 className="section-title">Meus cursos</h2>
      {mine.courses.length === 0 && <p className="muted">Você ainda não tem cursos liberados. Veja o <Link href="/catalogo">catálogo de cursos</Link>.</p>}
      <div className="grid">
        {mine.courses.map((c, i) => (
          <CourseCard
            key={c.id}
            course={c}
            progress={progress[i]}
            cta={progress[i]?.started ? "Continuar" : "Começar"}
            href={progress[i]?.resumeLessonId ? `/aulas/${progress[i]!.resumeLessonId}` : undefined}
          />
        ))}
      </div>
    </>
  );
}
