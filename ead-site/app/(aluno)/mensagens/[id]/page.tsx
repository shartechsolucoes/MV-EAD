import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { FiArrowLeft } from "react-icons/fi";
import { ActionForm } from "@/components/ActionForm";
import { replyConversation } from "@/lib/actions";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/format";

type Thread = {
  id: number;
  subject: string;
  status: "OPEN" | "CLOSED";
  course: { id: number; title: string } | null;
  messages: { id: number; body: string; fromStaff: boolean; createdAt: string; author: { name: string } }[];
};

export const metadata = { title: "Mensagem | EAD Móveis de Valor" };

export default async function ThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await api<{ conversation: Thread }>(`/me/conversations/${Number(id)}`);
  if (!result.ok) {
    if (result.status === 401) redirect("/login");
    notFound();
  }
  const c = result.data.conversation;

  return (
    <div className="pane">
      <header className="pane-head">
        <Link href="/mensagens" className="pane-back" aria-label="Voltar às conversas"><FiArrowLeft size={20} /></Link>
        <div>
          <strong>{c.subject}</strong>
          <small>{c.course ? c.course.title : "Assunto geral"} · {c.status === "OPEN" ? "Aberta" : "Encerrada pela equipe"}</small>
        </div>
      </header>

      <div className="pane-body chat">
        {c.messages.map((m) => (
          <div key={m.id} className={`bubble ${m.fromStaff ? "from-staff" : "from-me"}`}>
            <div className="bubble-head">
              <strong>{m.fromStaff ? `Equipe · ${m.author.name}` : "Você"}</strong>
              <time>{formatDateTime(m.createdAt)}</time>
            </div>
            <p>{m.body}</p>
          </div>
        ))}
      </div>

      <div className="pane-foot">
        {c.status === "CLOSED" && <p className="muted pane-note">Esta conversa foi encerrada. Se responder, ela volta a ficar aberta.</p>}
        <ActionForm action={replyConversation} submit="Enviar">
          <input type="hidden" name="conversationId" value={c.id} />
          <label className="field">
            <span className="sr-only">Sua resposta</span>
            <textarea name="body" rows={2} required maxLength={4000} placeholder="Mensagem..." />
          </label>
        </ActionForm>
      </div>
    </div>
  );
}
