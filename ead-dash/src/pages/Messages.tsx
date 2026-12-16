import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useOutletContext, useParams } from "react-router-dom";
import { api } from "../api";
import { useLoad } from "../useLoad";

type Status = "OPEN" | "CLOSED";
type Conversation = {
  id: number;
  subject: string;
  status: Status;
  lastMessageAt: string;
  lastFromStaff: boolean;
  unread: boolean;
  course: { id: number; title: string } | null;
  account: { id: number; name: string; email: string | null };
};
type Thread = Conversation & {
  messages: { id: number; body: string; fromStaff: boolean; createdAt: string; author: { name: string } }[];
};

const when = (value: string) => new Date(value).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
const FILTERS: { value: Status | "ALL"; label: string }[] = [
  { value: "OPEN", label: "Abertas" },
  { value: "CLOSED", label: "Encerradas" },
  { value: "ALL", label: "Todas" },
];

export function MessagesPage() {
  const { id } = useParams();
  const [status, setStatus] = useState<Status | "ALL">("OPEN");
  const list = useLoad<{ conversations: Conversation[]; unread: number; total: number }>(`/admin/conversations?status=${status}`);
  const selected = id ? Number(id) : null;
  const { refreshUnread } = useOutletContext<{ refreshUnread: () => Promise<void> }>();
  const refresh = async () => {
    await Promise.all([list.reload(), refreshUnread()]);
  };

  return (
    <>
      <h1>Mensagens</h1>
      <div className="inbox">
        <section className="inbox-list">
          <div className="segmented" role="tablist">
            {FILTERS.map((f) => (
              <button key={f.value} role="tab" aria-selected={status === f.value} className={status === f.value ? "is-active" : ""} onClick={() => setStatus(f.value)}>
                {f.label}
              </button>
            ))}
          </div>
          {list.error && <p className="alert" role="alert">{list.error}</p>}
          {list.data?.conversations.length === 0 && <p className="muted inbox-empty">Nenhuma conversa aqui.</p>}
          {list.data?.conversations.map((c) => (
            <Link key={c.id} to={`/mensagens/${c.id}`} className={`inbox-item${c.unread ? " is-unread" : ""}${selected === c.id ? " is-selected" : ""}`}>
              <span className="inbox-item-top">
                <strong>{c.account.name}</strong>
                <time>{when(c.lastMessageAt)}</time>
              </span>
              <span className="inbox-subject">{c.subject}</span>
              <span className="inbox-meta">
                {c.course?.title ?? "Assunto geral"}
                {c.unread ? " · aguardando resposta" : ""}
              </span>
            </Link>
          ))}
        </section>
        <section className="inbox-thread">
          {selected ? (
            <ThreadView key={selected} id={selected} onChange={refresh} />
          ) : (
            <p className="muted inbox-empty">Selecione uma conversa.</p>
          )}
        </section>
      </div>
    </>
  );
}

function ThreadView({ id, onChange }: { id: number; onChange: () => Promise<void> }) {
  const navigate = useNavigate();
  const { data, error, reload, setError } = useLoad<{ conversation: Thread }>(`/admin/conversations/${id}`);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const c = data?.conversation;
  const loaded = Boolean(c);

  // Abrir a conversa marca como lida: atualiza a lista e o contador do menu.
  useEffect(() => {
    if (loaded) void onChange();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    try {
      await action();
      await Promise.all([reload(), onChange()]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function reply(e: FormEvent) {
    e.preventDefault();
    void run(async () => {
      await api(`/admin/conversations/${id}/messages`, "POST", { body: text });
      setText("");
    });
  }

  if (error && !c) return <p className="alert" role="alert">{error}</p>;
  if (!c) return <p className="muted inbox-empty">Carregando...</p>;

  return (
    <>
      <header className="thread-head">
        <div>
          <h2>{c.subject}</h2>
          <p className="muted">
            <Link to={`/alunos/${c.account.id}`}>{c.account.name}</Link>
            {c.account.email ? ` · ${c.account.email}` : ""} · {c.course?.title ?? "Assunto geral"}
          </p>
        </div>
        <div className="actions">
          <button className="button small ghost" onClick={() => navigate("/mensagens")}>Fechar</button>
          <button className="button small ghost" disabled={busy} onClick={() => run(() => api(`/admin/conversations/${id}`, "PATCH", { status: c.status === "OPEN" ? "CLOSED" : "OPEN" }))}>
            {c.status === "OPEN" ? "Encerrar conversa" : "Reabrir"}
          </button>
        </div>
      </header>
      {error && <p className="alert" role="alert">{error}</p>}
      <div className="bubbles">
        {c.messages.map((m) => (
          <div key={m.id} className={`bubble ${m.fromStaff ? "mine" : "theirs"}`}>
            <div className="bubble-head">
              <strong>{m.fromStaff ? m.author.name : c.account.name}</strong>
              <time>{when(m.createdAt)}</time>
            </div>
            <p>{m.body}</p>
          </div>
        ))}
      </div>
      <form className="reply" onSubmit={reply}>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={4000} placeholder="Escreva a resposta ao aluno" required />
        <button className="button" disabled={busy || !text.trim()}>{busy ? "Enviando..." : "Responder"}</button>
      </form>
    </>
  );
}
