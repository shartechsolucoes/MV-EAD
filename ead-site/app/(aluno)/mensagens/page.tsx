import Link from "next/link";
import { FiSend } from "react-icons/fi";

export const metadata = { title: "Mensagens | EAD Móveis de Valor" };

export default function MessagesPage() {
  return (
    <div className="inbox-empty">
      <span className="inbox-empty-icon"><FiSend size={34} /></span>
      <h1>Suas mensagens</h1>
      <p>Fale com a equipe sobre cursos, aulas, avaliações ou certificados.</p>
      <Link href="/mensagens/nova" className="button accent">Enviar mensagem</Link>
    </div>
  );
}
