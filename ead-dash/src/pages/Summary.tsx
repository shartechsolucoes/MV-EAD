import { type CSSProperties } from "react";
import { FiArrowRight, FiAward, FiBookOpen, FiCheckSquare, FiMessageCircle, FiUsers } from "react-icons/fi";
import { Link, useOutletContext } from "react-router-dom";
import { CourseCover } from "../CourseCover";
import { StudyArt } from "../StudyArt";
import { useLoad } from "../useLoad";

type Summary = {
  students: number;
  activeEnrollments: number;
  pendingRequests: number;
  certificates: number;
  requestsMonth: { total: number; approved: number };
};
type Request = { id: number; createdAt: string; account: { id: number; name: string }; course: { title: string } };
type Course = { id: number; title: string; active: boolean; imageId: number | null; _count: { modules: number; enrollments: number } };
type Conversation = { id: number; subject: string; unread: boolean; account: { name: string } };

const number = (n: number) => n.toLocaleString("pt-BR");
const day = (value: string) => new Date(value).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "?";

function greeting() {
  const hour = Number(new Date().toLocaleString("en-US", { hour: "numeric", hourCycle: "h23", timeZone: "America/Sao_Paulo" }));
  return hour < 5 || hour >= 18 ? "Boa noite" : hour < 12 ? "Bom dia" : "Boa tarde";
}

export function SummaryPage() {
  const { name } = useOutletContext<{ name: string }>();
  const summary = useLoad<Summary>("/admin/reports/summary");
  const requests = useLoad<{ requests: Request[] }>("/admin/enrollment-requests?status=PENDING");
  const courses = useLoad<{ courses: Course[] }>("/admin/courses");
  const inbox = useLoad<{ conversations: Conversation[]; unread: number }>("/admin/conversations?status=OPEN&page=1");
  const error = summary.error || requests.error || courses.error || inbox.error;

  const data = summary.data;
  // A API traz da mais antiga para a mais nova: a primeira é quem espera há mais tempo.
  const waiting = requests.data?.requests ?? [];
  const next = waiting[0];
  const ranking = (courses.data?.courses ?? []).filter((c) => c.active).sort((a, b) => b._count.enrollments - a._count.enrollments);
  const top = ranking[0]?._count.enrollments ?? 0;
  const month = data?.requestsMonth;
  const percent = month?.total ? Math.round((month.approved / month.total) * 100) : 0;
  const unread = inbox.data?.unread ?? 0;

  const tiles = data && [
    { icon: FiUsers, label: "Alunos ativos", value: data.students, to: "/alunos", bg: "#ebe7ff", fg: "#7a5be0" },
    { icon: FiBookOpen, label: "Matrículas ativas", value: data.activeEnrollments, to: "/cursos", bg: "#ffe9e6", fg: "#e4586c" },
    { icon: FiCheckSquare, label: "Liberações pendentes", value: data.pendingRequests, to: "/liberacoes", bg: "#e0f5ec", fg: "#2f9e6b" },
    { icon: FiAward, label: "Certificados", value: data.certificates, to: "/cursos", bg: "#fff0de", fg: "#e88a2a" },
  ];

  return (
    <>
      {error && <p className="alert" role="alert">{error}</p>}
      <div className="home">
        <div className="home-main">
          <section className="hello">
            <div className="hello-text">
              <h1>{greeting()}, <b>{name.split(" ")[0] || "equipe"}!</b></h1>
              <p>{!data ? "Carregando o resumo do EAD." : data.pendingRequests === 0 ? "Nenhum aluno esperando liberação." : data.pendingRequests === 1 ? "1 pedido de matrícula espera liberação." : `${number(data.pendingRequests)} pedidos de matrícula esperam liberação.`}</p>
              <Link to={data?.pendingRequests ? "/liberacoes" : "/cursos"} className="pill-button">{data?.pendingRequests ? "Ver liberações" : "Ver cursos"} <FiArrowRight size={18} /></Link>
            </div>
            <div className="hello-art"><StudyArt /></div>
          </section>

          {next && (
            <section>
              <div className="home-head"><h2>Próxima liberação</h2><Link to="/liberacoes">Ver todas</Link></div>
              <div className="resume">
                <span className="resume-avatar">{initials(next.account.name)}</span>
                <div>
                  <strong>{next.account.name}</strong>
                  <span>{next.course.title}</span>
                  <small>Pedido em {day(next.createdAt)}</small>
                </div>
                <Link to={`/alunos/${next.account.id}`} className="pill-button">Abrir aluno</Link>
              </div>
            </section>
          )}

          {tiles && (
            <section>
              <div className="home-head"><h2>Números do EAD</h2></div>
              <div className="skills">
                {tiles.map(({ icon: Icon, label, value, to, bg, fg }) => (
                  <Link key={label} to={to} className="skill" style={{ "--bg-skill": bg, "--fg-skill": fg } as CSSProperties}>
                    <span className="skill-icon"><Icon size={21} /></span>
                    <span><strong>{number(value)}</strong><small>{label}</small></span>
                    <FiArrowRight size={16} aria-hidden="true" />
                  </Link>
                ))}
              </div>
            </section>
          )}

          {ranking.length > 0 && (
            <section>
              <div className="home-head"><h2>Cursos ativos</h2><Link to="/cursos">Ver todos</Link></div>
              <div className="more">
                {ranking.slice(0, 6).map((c) => (
                  <Link key={c.id} to={`/cursos/${c.id}`}><CourseCover imageId={c.imageId} /><span>{c.title}<small>{c._count.modules} {c._count.modules === 1 ? "módulo" : "módulos"}</small></span></Link>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="home-side">
          {month && (
            <section className="side-panel">
              <h2>Liberações em 30 dias</h2>
              <div className="goal">
                <div className="ring" style={{ "--p": percent } as CSSProperties} role="img" aria-label={`${month.approved} de ${month.total} pedidos liberados`}>
                  <div><strong>{month.total ? `${percent}%` : "–"}</strong><small>{number(month.approved)} / {number(month.total)}</small></div>
                </div>
                <div>
                  <strong>{month.total === 0 ? "Sem pedidos" : percent === 100 ? "Tudo em dia!" : "Pedidos recentes"}</strong>
                  <p>{month.total === 0 ? "Nenhum pedido novo no período." : percent === 100 ? "Todos os pedidos do período foram liberados." : `${number(month.total - month.approved)} do período ainda sem liberação.`}</p>
                </div>
              </div>
            </section>
          )}

          {ranking.length > 0 && (
            <section className="side-panel">
              <h2>Mais matrículas</h2>
              <ol className="ranking">
                {ranking.slice(0, 5).map((c, i) => (
                  <li key={c.id}>
                    <Link to={`/cursos/${c.id}`}>
                      <span className={`medal m${i + 1}`}>{i + 1}</span>
                      <span className="ranking-text">{c.title}<i><b style={{ width: `${top ? (c._count.enrollments / top) * 100 : 0}%` }} /></i></span>
                      <strong>{number(c._count.enrollments)}</strong>
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <section className="side-panel is-tinted">
            <div className="home-head"><h2>Mensagens</h2><Link to="/mensagens">Abrir</Link></div>
            <div className="inbox-teaser">
              <span className="teaser-icon"><FiMessageCircle size={28} /></span>
              <div><strong>{unread === 0 ? "Nenhuma sem resposta" : unread === 1 ? "1 conversa não lida" : `${unread} conversas não lidas`}</strong><p>{inbox.data?.conversations.length ? "Conversas abertas mais recentes:" : "Não há conversas abertas."}</p></div>
            </div>
            <ul className="teaser-list">
              {inbox.data?.conversations.slice(0, 3).map((c) => (
                <li key={c.id}><Link to={`/mensagens/${c.id}`} className={c.unread ? "is-unread" : undefined}><strong>{c.account.name}</strong><span>{c.subject}</span></Link></li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </>
  );
}
