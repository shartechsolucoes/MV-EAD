import { FiMail } from "react-icons/fi";
import { RichText } from "@/components/RichText";
import { OpenTourButton } from "@/components/WelcomeTour";
import { load } from "@/lib/api";

const TERMS_PAGE_ID = 6;
const CONTACT = "curso@moveisdevalor.com.br";

export const metadata = { title: "Ajuda | EAD Móveis de Valor" };

export default async function HelpPage() {
  const { page } = await load<{ page: { title: string; content: string | null } }>(`/pages/${TERMS_PAGE_ID}`);

  return (
    <>
      <h1>Ajuda</h1>
      <p><OpenTourButton /></p>
      <section className="notice">
        <span className="notice-icon"><FiMail size={20} /></span>
        <div className="notice-body">
          <h2>Fale com a gente</h2>
          <div className="rich-text">
            <p>Dúvidas sobre liberação de cursos, avaliações ou certificados: escreva para <a href={`mailto:${CONTACT}`}>{CONTACT}</a> informando seu nome completo.</p>
            <p>As liberações são feitas em horário comercial, das 9h às 17h.</p>
          </div>
        </div>
      </section>
      <div className="card" id="termo">
        <h2>Termo de uso</h2>
        <RichText html={page.content} />
      </div>
    </>
  );
}
