import Link from "next/link";
import { FiArrowLeft } from "react-icons/fi";
import { ActionForm } from "@/components/ActionForm";
import { Field } from "@/components/Field";
import { createConversation } from "@/lib/actions";
import { load } from "@/lib/api";

export const metadata = { title: "Nova mensagem | EAD Móveis de Valor" };

export default async function NewMessagePage() {
  const { courses } = await load<{ courses: { id: number; title: string }[] }>("/me/courses");

  return (
    <div className="pane">
      <header className="pane-head">
        <Link href="/mensagens" className="pane-back" aria-label="Voltar às conversas"><FiArrowLeft size={20} /></Link>
        <div>
          <strong>Nova mensagem</strong>
          <small>A equipe responde em horário comercial.</small>
        </div>
      </header>
      <div className="pane-body">
        <ActionForm action={createConversation} submit="Enviar mensagem">
          <Field label="Assunto" name="subject" required maxLength={150} />
          <label className="field">
            <span>Curso (opcional)</span>
            <select name="courseId" defaultValue="">
              <option value="">Nenhum curso específico</option>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Mensagem</span>
            <textarea name="body" rows={6} required maxLength={4000} />
          </label>
        </ActionForm>
      </div>
    </div>
  );
}
