"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FiEdit } from "react-icons/fi";

export type InboxConversation = {
  id: number;
  subject: string;
  status: "OPEN" | "CLOSED";
  lastMessageAt: string;
  lastFromStaff: boolean;
  unread: boolean;
  course: { id: number; title: string } | null;
};

// Tempo curto no estilo do Instagram: "agora", "5 min", "3 h", "2 d", "4 sem".
function ago(value: string) {
  const min = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  if (min < 1) return "agora";
  if (min < 60) return `${min} min`;
  if (min < 1440) return `${Math.floor(min / 60)} h`;
  if (min < 10080) return `${Math.floor(min / 1440)} d`;
  return `${Math.floor(min / 10080)} sem`;
}

const initials = (text: string) =>
  text.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";

export function InboxList({ conversations, name }: { conversations: InboxConversation[]; name: string }) {
  const pathname = usePathname();

  return (
    <>
      <div className="inbox-head">
        <strong>{name}</strong>
        <Link href="/mensagens/nova" className="inbox-new" title="Nova mensagem" aria-label="Nova mensagem">
          <FiEdit size={20} />
        </Link>
      </div>
      <div className="inbox-label">Mensagens</div>
      {conversations.length === 0 ? (
        <p className="inbox-none">Nenhuma conversa ainda.</p>
      ) : (
        <ul className="inbox-list">
          {conversations.map((c) => {
            const active = pathname === `/mensagens/${c.id}`;
            const status = c.unread ? "Nova resposta da equipe" : c.lastFromStaff ? "Equipe respondeu" : "Você enviou";
            return (
              <li key={c.id}>
                <Link
                  href={`/mensagens/${c.id}`}
                  className={`inbox-item${active ? " is-active" : ""}${c.unread ? " is-unread" : ""}`}
                  aria-current={active ? "page" : undefined}
                >
                  <span className={`inbox-avatar${c.status === "OPEN" ? " is-open" : ""}`}>
                    <span>{initials(c.course?.title ?? c.subject)}</span>
                  </span>
                  <span className="inbox-text">
                    <strong>{c.subject}</strong>
                    <small>
                      <span className="inbox-preview">{status}</span>
                      <span aria-hidden="true">&nbsp;·&nbsp;</span>
                      <time dateTime={c.lastMessageAt} suppressHydrationWarning>{ago(c.lastMessageAt)}</time>
                    </small>
                  </span>
                  {c.unread && <span className="inbox-dot" aria-label="Não lida" />}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
