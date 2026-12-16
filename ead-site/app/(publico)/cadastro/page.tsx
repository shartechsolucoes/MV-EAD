import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { AuthShell } from "@/components/AuthShell";
import type { BrandedCourse } from "@/components/CourseHero";
import { Field } from "@/components/Field";
import { PhoneField } from "@/components/PhoneField";
import { signup } from "@/lib/actions";
import { api, load } from "@/lib/api";

export const metadata = { title: "Cadastro | EAD Móveis de Valor" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ curso?: string }> }) {
  const { curso } = await searchParams;
  const { courses } = await load<{ courses: { id: number; title: string }[] }>("/courses");
  const chosen = courses.find((c) => String(c.id) === curso);
  // Se a consulta da identidade falhar, o cadastro abre com o visual padrão.
  const branded = chosen ? await api<{ course: BrandedCourse }>(`/courses/${chosen.id}/public`) : null;
  const course = branded?.ok ? branded.data.course : null;

  return (
    <AuthShell
      wide
      title="Matrícula"
      subtitle="Preencha seus dados. Assim que o curso for liberado, você já pode começar."
      course={course}
      heroTitle={course?.title ?? "Comece seu curso"}
      heroText={course?.hotsite?.summary ?? "Cadastre-se, aguarde a liberação e assista às aulas quando quiser."}
    >
        <ActionForm action={signup} submit="Cadastrar" hideOnSuccess>
          <label className="field">
            <span>Curso</span>
            <select name="courseId" required defaultValue={chosen ? curso : ""}>
              <option value="" disabled>Selecione o curso</option>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </label>
          <Field label="Nome completo" name="name" autoComplete="name" required />
          <div className="form-columns">
            <Field label="E-mail" name="email" type="email" autoComplete="email" required />
            <Field label="Usuário (letras e números)" name="username" autoComplete="username" pattern="[A-Za-z0-9 ]+" required />
            <Field label="Senha (mínimo 6)" name="password" type="password" autoComplete="new-password" minLength={6} required />
            <Field label="Confirme a senha" name="confirm" type="password" autoComplete="new-password" required />
            <Field label="CPF" name="cpf" maxLength={16} />
            <label className="field">
              <span>Sexo</span>
              <select name="sex" defaultValue="">
                <option value="">Não informar</option>
                <option value="1">Feminino</option>
                <option value="2">Masculino</option>
              </select>
            </label>
            <PhoneField label="Telefone" name="phone" autoComplete="tel" />
            <PhoneField label="Celular" name="cell" />
            <Field label="CEP" name="cep" autoComplete="postal-code" maxLength={12} required />
            <Field label="Endereço" name="address" autoComplete="street-address" required />
            <Field label="Número" name="addressNumber" maxLength={10} />
            <Field label="Complemento" name="complement" />
            <Field label="Bairro" name="district" required />
            <Field label="Cidade" name="city" required />
            <Field label="Loja" name="store" />
            <label className="field">
              <span>Como nos conheceu?</span>
              <select name="referralSource" required defaultValue="">
                <option value="" disabled>Selecione</option>
                <option value="S">Site</option>
                <option value="E">E-mail</option>
                <option value="T">Telefone</option>
                <option value="A">Amigo</option>
              </select>
            </label>
          </div>
          <label className="check">
            <input type="checkbox" name="terms" required />
            <span>Li e aceito o <Link href="/termo" target="_blank">termo de uso</Link>.</span>
          </label>
        </ActionForm>
        <p className="login-link">Já é aluno? <Link href="/login">Entrar</Link></p>
    </AuthShell>
  );
}
