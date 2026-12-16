export type Lesson = { id: number; title: string; module: string; passingGrade: number; hasAssessment: boolean };
export type Student = {
  accountId: number;
  imageId: number | null;
  name: string;
  email: string | null;
  cpf: string | null;
  phone: string | null;
  store: string | null;
  city: string | null;
  state: string | null;
  active: boolean;
  average: number | null;
  doneAverage: number | null;
  done: number;
  completedLessons: number;
  belowAverage: number;
  accessed: { lessonId: number; at: string | null }[];
  grades: { lessonId: number; best: number | null; attempts: number; bestAt?: string | null }[];
  extras: { lessonId: number; extra: number }[];
};
export type Report = { course: { id: number; title: string; average: number }; lessons: Lesson[]; allLessons: Lesson[]; students: Student[] };

export const plain = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export const grade = (v: number | null | undefined) => (v === null || v === undefined ? "" : v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }));

export const place = (s: Student) => [s.city, s.state].filter(Boolean).join("/");
export const bestOf = (s: Student, lessonId: number) => s.grades.find((g) => g.lessonId === lessonId)?.best;
export function accessOf(s: Student | undefined, lessonId: number) {
  const found = s?.accessed.find((a) => a.lessonId === lessonId);
  if (!found) return "Não acessou";
  return found.at ? `Acessou em ${new Date(found.at).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : "Acessou";
}
// Verde: alcançou a média do curso; vermelho: ficou abaixo. Sem média exigida ou sem nota, sem cor.
export const toneFor = (v: number | null | undefined, required: number) => (v === null || v === undefined || !required ? "" : v >= required ? "ok" : "bad");
export const pill = (v: number | null | undefined, required: number) => {
  const tone = toneFor(v, required);
  return `grade-pill${tone ? ` is-${tone}` : ""}`;
};
// Regras de cálculo, mostradas na tela e nos PDFs de notas.
export function ruleList(r: Report) {
  const without = r.allLessons.length - r.lessons.length;
  return [
    r.course.average > 0 && `Média exigida: ${grade(r.course.average)}.`,
    "Vale a maior nota de cada avaliação. Na média do curso, avaliação não feita conta como zero.",
    without > 0 && `O curso tem ${r.allLessons.length} aulas; ${without} sem avaliação (S/A) contam como concluídas e não entram nas médias. As demais contam quando a avaliação foi feita.`,
  ].filter((text): text is string => Boolean(text));
}
// S/A: aula sem avaliação.
export const cell = (s: Student, l: Lesson) => (l.hasAssessment ? grade(bestOf(s, l.id)) : "S/A");
