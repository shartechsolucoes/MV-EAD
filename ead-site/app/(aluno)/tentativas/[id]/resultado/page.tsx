import Link from "next/link";
import { AttemptHeader, type AttemptLesson } from "@/components/AttemptHeader";
import { load } from "@/lib/api";

type Result = {
  lessonId: number;
  lesson: AttemptLesson;
  grade: string | null;
  answers: { question: string; answer: string; correct: boolean }[];
};

export const metadata = { title: "Resultado | EAD Móveis de Valor" };

export default async function ResultPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const result = await load<Result>(`/attempts/${id}/result`);

  return (
    <>
      <AttemptHeader lesson={result.lesson} title={`Resultado${result.grade !== null ? `: nota ${Number(result.grade).toFixed(1)}` : ""}`} />
      <div className="card">
        {result.answers.map((a, i) => (
          <div className="result-item" key={i}>
            <strong>{a.question}</strong>
            <p className={a.correct ? "done" : "result-wrong"} style={{ margin: ".25rem 0 0" }}>
              {a.correct ? "Certa" : "Errada"}: {a.answer}
            </p>
          </div>
        ))}
        <div className="links"><Link href={`/aulas/${result.lessonId}`}>Voltar para a aula</Link></div>
      </div>
    </>
  );
}
