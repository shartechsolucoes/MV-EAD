import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { LoginForm } from "@/components/LoginForm";

export const metadata = { title: "Entrar | EAD Móveis de Valor" };

export default function LoginPage() {
  return (
    <AuthShell title="Bem-vindo de volta" subtitle="Entre com sua conta de aluno">
      <LoginForm />
      <p className="login-link"><Link href="/esqueci-senha">Esqueci a senha</Link></p>
      <p className="login-link">Ainda não é aluno? <Link href="/cadastro">Faça sua matrícula</Link></p>
      <p className="login-terms">Ao entrar, você concorda com o <Link href="/termo" target="_blank">termo de uso</Link>.</p>
    </AuthShell>
  );
}
