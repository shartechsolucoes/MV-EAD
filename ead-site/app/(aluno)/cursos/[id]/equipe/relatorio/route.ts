import { api } from "@/lib/api";

type Lesson = { title: string; completed: boolean; bestGrade: number | null; hasAssessment: boolean };
type Team = {
  company: { name: string };
  course: { title: string };
  students: {
    name: string; lastLoginAt: string | null; certificate: boolean; started: boolean; progress: number; completedLessons: number; totalLessons: number;
    belowAverage: number; assessmentsDone: number; assessmentsTotal: number; average: number | null; modules: { title: string; lessons: Lesson[] }[];
  }[];
};

// Planilha CSV para o Excel em português: separador ";", vírgula decimal e BOM para os acentos.
const cell = (v: string | number | null) => {
  const s = v === null ? "" : typeof v === "number" ? String(v).replace(".", ",") : v;
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const day = (v: string | null) => (v ? new Date(v).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "");
const slug = (v: string) => v.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

/** Relatório da equipe do coordenador: uma linha por aluno e uma coluna por aula. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await api<Team>(`/me/team/courses/${Number(id)}`);
  if (!result.ok) return new Response(result.error, { status: result.status === 401 ? 401 : 404 });
  const { company, course, students } = result.data;

  const lessons = students[0]?.modules.flatMap((m) => m.lessons.map((l) => `${m.title} - ${l.title}`)) ?? [];
  const head = ["Aluno", "Situação", "Progresso (%)", "Aulas concluídas", "Total de aulas", "Avaliações feitas", "Total de avaliações", "Média", "Abaixo da média", "Certificado", "Último acesso", ...lessons];
  const rows = students.map((s) => [
    s.name, s.certificate ? "Certificado" : s.started ? "Em andamento" : "Não começou", s.progress, s.completedLessons, s.totalLessons, s.assessmentsDone, s.assessmentsTotal,
    s.average, s.belowAverage, s.certificate ? "Sim" : "Não", day(s.lastLoginAt),
    // Aula com avaliação mostra a nota; sem avaliação, se foi concluída.
    ...s.modules.flatMap((m) => m.lessons.map((l) => (l.hasAssessment ? l.bestGrade : l.completed ? "Concluída" : ""))),
  ]);
  const csv = "\uFEFF" + [[`Empresa: ${company.name}`], [`Curso: ${course.title}`], [`Gerado em: ${new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}`], [], head, ...rows]
    .map((r) => r.map(cell).join(";")).join("\r\n");

  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="equipe-${slug(course.title)}.csv"`,
      "cache-control": "no-store",
    },
  });
}
