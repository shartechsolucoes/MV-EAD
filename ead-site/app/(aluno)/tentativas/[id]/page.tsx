import { redirect } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { AttemptHeader, type AttemptLesson } from "@/components/AttemptHeader";
import { submitAttempt } from "@/lib/actions";
import { load } from "@/lib/api";

type Data = {
  completed: boolean;
  lesson: AttemptLesson;
  questions: { id: number; title: string; answers: { id: number; title: string }[] }[];
};

export const metadata = { title: "Avaliação | EAD Móveis de Valor" };

export default async function AttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const { completed, lesson, questions } = await load<Data>(`/attempts/${id}/questions`);
  if (completed) redirect(`/tentativas/${id}/resultado`);

  return (
    <div className="quiz">
      <AttemptHeader
        lesson={lesson}
        title="Avaliação"
        sub={`${questions.length} ${questions.length === 1 ? "pergunta" : "perguntas"}. Responda todas para enviar.`}
      />
      <ActionForm action={submitAttempt} submit="Enviar respostas">
        <input type="hidden" name="attemptId" value={id} />
        {questions.map((q) => (
          <fieldset className="options card" key={q.id}>
            <legend className="question-title">{q.title}</legend>
            {q.answers.map((a) => (
              <label className="option" key={a.id}>
                <input type="radio" name={`q${q.id}`} value={a.id} required />
                <span>{a.title}</span>
              </label>
            ))}
          </fieldset>
        ))}
      </ActionForm>
    </div>
  );
}
