import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { AuthShell } from "@/components/AuthShell";
import { Field } from "@/components/Field";
import { forgotPassword } from "@/lib/actions";

export const metadata = { title: "Esqueci a senha | EAD Móveis de Valor" };

export default function ForgotPage() {
  return (
    <AuthShell
      title="Esqueci a senha"
      subtitle="Informe seu e-mail e enviaremos as instruções para criar uma nova senha."
      heroTitle="Volte para suas aulas"
      heroText="Recupere o acesso e continue de onde parou."
    >
      <ActionForm action={forgotPassword} submit="Enviar instruções" hideOnSuccess>
        <Field label="E-mail" name="email" type="email" autoComplete="email" required />
      </ActionForm>
      <p className="login-link"><Link href="/login">Voltar ao login</Link></p>
    </AuthShell>
  );
}
