import Link from "next/link";
import { FiAlertCircle, FiCheck, FiChevronDown, FiLock, FiPlay } from "react-icons/fi";

export type ModuleLock =
  | { type: "grade"; title: string; average: number; requiredAverage: number }
  | { type: "date"; availableFrom: string }
  | { type: "course" };

export type ProgressModule = {
  id: number;
  title: string;
  requiredAverage: number;
  average: number | null;
  locked: boolean;
  lock: ModuleLock | null;
  lessons: { id: number; title: string; hasAssessment: boolean; bestGrade: number | null; passingGrade?: number; completed: boolean; locked: boolean }[];
};

function lockReason(lock: ModuleLock | null) {
  if (!lock) return undefined;
  if (lock.type === "course") return "Bloqueado: o curso ainda não foi liberado para você. Solicite o acesso; a liberação é feita pela nossa equipe.";
  if (lock.type === "date") return `Bloqueado por data: este módulo será liberado em ${new Date(lock.availableFrom).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}.`;
  return `Bloqueado por falta de nota: sua média em "${lock.title}" é ${lock.average.toFixed(1)} e a exigida é ${lock.requiredAverage.toFixed(1)}. Faça as avaliações desse módulo para atingir a média.`;
}

/** Módulo que começa aberto: o da aula atual, senão o primeiro liberado com aula pendente, senão o primeiro. */
function initialOpenId(modules: ProgressModule[], currentLessonId?: number) {
  const current = modules.find((m) => m.lessons.some((l) => l.id === currentLessonId));
  const pending = modules.find((m) => !m.locked && m.lessons.some((l) => !l.completed));
  return (current ?? pending ?? modules[0])?.id;
}

export function CourseModules({ modules, currentLessonId }: { modules: ProgressModule[]; currentLessonId?: number }) {
  const openId = initialOpenId(modules, currentLessonId);
  return (
    <aside className="playlist">
      <h2 className="playlist-title">Aulas do curso</h2>
      {modules.map((m) => {
        const reason = lockReason(m.lock);
        return (
          // name igual em todos: o navegador fecha o módulo aberto ao abrir outro
          <details className="playlist-module" name="course-modules" key={m.id} open={m.id === openId}>
            <summary className="module-head" title={reason}>
              <h3>{m.locked && <FiLock size={13} aria-hidden="true" />} {m.title}</h3>
              <span className="module-meta">
                {m.average !== null && <span className="badge">Média {m.average.toFixed(1)}</span>}
                <span className="module-count">{m.lessons.filter((l) => l.completed).length}/{m.lessons.length}</span>
                <FiChevronDown className="module-chevron" aria-hidden="true" />
              </span>
            </summary>
            {reason && <p className="badge warn">{reason}</p>}
            <ul className="lesson-list">
              {m.lessons.map((l) => {
                const current = l.id === currentLessonId;
                // Fez a avaliação mas não chegou à nota mínima da aula.
                const below = l.bestGrade !== null && Boolean(l.passingGrade) && l.bestGrade < (l.passingGrade ?? 0);
                const Icon = l.locked ? FiLock : below ? FiAlertCircle : l.completed ? FiCheck : FiPlay;
                const state = l.locked ? "" : below ? " is-below" : l.completed ? " is-done" : "";
                const body = (
                  <>
                    <span className={`lesson-icon${current ? " is-current" : ""}${state}`}><Icon size={13} /></span>
                    <span className="lesson-text">
                      <span className="lesson-title">{l.title}</span>
                      {l.bestGrade !== null && (
                        <span className={`badge${below ? " is-below" : ""}`}>
                          Nota {l.bestGrade.toFixed(1)}{below && ` · abaixo de ${(l.passingGrade ?? 0).toFixed(1)}`}
                        </span>
                      )}
                    </span>
                  </>
                );
                return (
                  <li key={l.id}>
                    {l.locked ? (
                      <span className="lesson-row is-locked" title={reason}>{body}</span>
                    ) : (
                      <Link href={`/aulas/${l.id}`} className={`lesson-row${current ? " is-current" : ""}`} aria-current={current ? "page" : undefined}>{body}</Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </details>
        );
      })}
    </aside>
  );
}
