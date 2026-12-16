import { CourseCard } from "@/components/CourseCard";
import { load } from "@/lib/api";

type Course = { id: number; title: string; workload: string; imageId: number | null };

export const metadata = { title: "Catálogo de cursos | EAD Móveis de Valor" };

export default async function CatalogPage() {
  const [mine, all] = await Promise.all([
    load<{ courses: Course[] }>("/me/courses"),
    load<{ courses: Course[] }>("/courses"),
  ]);
  const mineIds = new Set(mine.courses.map((c) => c.id));
  const others = all.courses.filter((c) => !mineIds.has(c.id));

  return (
    <>
      <h1>Catálogo de cursos</h1>
      <p className="muted page-lead">Abra um curso para ver os detalhes e solicitar acesso.</p>
      {others.length === 0 && <p className="muted">Você já tem acesso a todos os cursos disponíveis.</p>}
      <div className="grid">
        {others.map((c) => (
          <CourseCard key={c.id} course={c} cta="Ver detalhes" />
        ))}
      </div>
    </>
  );
}
