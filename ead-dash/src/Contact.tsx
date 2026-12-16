import { FaWhatsapp } from "react-icons/fa";
import { FiMail } from "react-icons/fi";
import { formatPhone } from "./phone";

// Aceita DDD + número, com ou sem zero na frente e com ou sem o 55 do Brasil.
function whatsappNumber(phone: string) {
  const digits = phone.replace(/\D/g, "").replace(/^0+/, "");
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith("55")) return digits;
  return null;
}

export function PhoneLink({ phone }: { phone: string | null }) {
  if (!phone) return null;
  const number = whatsappNumber(phone);
  if (!number) return <>{formatPhone(phone)}</>;
  return (
    <a className="contact-link is-whatsapp" href={`https://wa.me/${number}`} target="_blank" rel="noopener noreferrer" title="Abrir conversa no WhatsApp">
      <FaWhatsapp size={16} aria-hidden="true" /> {formatPhone(phone)}
    </a>
  );
}

export function EmailLink({ email }: { email: string | null }) {
  if (!email) return null;
  return <a className="contact-link" href={`mailto:${encodeURIComponent(email).replace("%40", "@")}`} title="Enviar e-mail"><FiMail size={15} aria-hidden="true" /> {email}</a>;
}
