import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { AuthShell } from "@/components/AuthShell";
import { Field } from "@/components/Field";
import { resetPassword } from "@/lib/actions";

export const metadata = { title: "Redefinir senha | EAD Móveis de Valor" };

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;

  return (
    <AuthShell
      title="Redefinir senha"
      subtitle="Escolha uma nova senha para acessar seus cursos."
      heroTitle="Volte para suas aulas"
      heroText="Recupere o acesso e continue de onde parou."
    >
      <ActionForm action={resetPassword} submit="Trocar senha" hideOnSuccess>
        <input type="hidden" name="token" value={token} />
        <Field label="Nova senha (mínimo 6)" name="password" type="password" autoComplete="new-password" minLength={6} required />
        <Field label="Confirme a senha" name="confirm" type="password" autoComplete="new-password" required />
      </ActionForm>
      <p className="login-link"><Link href="/login">Ir para o login</Link></p>
    </AuthShell>
  );
}
