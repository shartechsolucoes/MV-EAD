import { FiInfo } from "react-icons/fi";
import { RichText } from "@/components/RichText";

/** Aviso do curso, escrito no painel admin; não aparece quando está vazio. */
export function CourseNotice({ html }: { html: string | null | undefined }) {
  if (!html) return null;
  return (
    <section className="notice is-compact" aria-label="Aviso do curso">
      <span className="notice-icon"><FiInfo size={20} /></span>
      <div className="notice-body">
        <h2>Aviso do curso</h2>
        <RichText html={html} />
      </div>
    </section>
  );
}
