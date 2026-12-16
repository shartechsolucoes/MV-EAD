import Link from "next/link";
import { FiAward, FiBookOpen, FiDownload, FiExternalLink, FiLinkedin, FiLock, FiMail, FiMapPin, FiPhone, FiUser } from "react-icons/fi";
import { EditablePanel } from "@/components/EditablePanel";
import { Field } from "@/components/Field";
import { PhoneField } from "@/components/PhoneField";
import { formatPhone } from "@/lib/phone";
import { PhotoUpload } from "@/components/PhotoUpload";
import { changePassword, updateProfile } from "@/lib/actions";
import { load } from "@/lib/api";
import { linkedinAddUrl, siteUrl } from "@/lib/site-url";

type Account = Record<"username" | "name" | "email" | "phone" | "cell" | "address" | "addressNumber" | "district" | "city" | "cep" | "complement", string | null> & {
  imageId: number | null;
};
type Certificates = { certificates: { issuedAt: string | null; available: boolean; code: string | null; course: { id: number; title: string; workload: string } }[] };

export const metadata = { title: "Minha conta | EAD Móveis de Valor" };

const initialsOf = (name: string) =>
  name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "?";

export default async function AccountPage() {
  const [{ account }, { certificates }, { courses }] = await Promise.all([
    load<{ account: Account }>("/me"),
    load<Certificates>("/me/certificates"),
    load<{ courses: unknown[] }>("/me/courses"),
  ]);
  const base = await siteUrl();
  const initial = (key: keyof Account) => (account[key] as string | null) ?? "";
  const place = [account.city, account.district].filter(Boolean).join(" · ");
  const contact: [string, string | null][] = [
    ["Nome completo", account.name],
    ["E-mail", account.email],
    ["Celular", formatPhone(account.cell)],
    ["Telefone", formatPhone(account.phone)],
  ];
  const street = [account.address, account.addressNumber].filter(Boolean).join(", ");
  const address: [string, string | null][] = [
    ["Endereço", [street, account.complement].filter(Boolean).join(" · ")],
    ["Bairro", account.district],
    ["Cidade", account.city],
    ["CEP", account.cep],
  ];

  return (
    <>
      <header className="page-head">
        <div>
          <h1 className="page-title">Minha conta</h1>
          <p className="page-sub">Sua foto, seus dados de contato e a senha de acesso.</p>
        </div>
      </header>

      <section className="panel profile">
        <PhotoUpload imageId={account.imageId} initials={initialsOf(account.name ?? "")} />
        <div className="profile-info">
          <h2>{account.name}</h2>
          <ul className="profile-facts">
            <li><FiUser size={14} /> {account.username}</li>
            {account.email && <li><FiMail size={14} /> {account.email}</li>}
            {(account.cell || account.phone) && <li><FiPhone size={14} /> {account.cell || account.phone}</li>}
            {place && <li><FiMapPin size={14} /> {place}</li>}
          </ul>
        </div>
        <div className="profile-tiles">
          <Link href="/cursos" className="mini-tile">
            <span className="mini-tile-icon"><FiBookOpen size={18} /></span>
            <span className="mini-tile-label">Cursos</span>
            <span className="mini-tile-value">{courses.length}</span>
          </Link>
          <div className="mini-tile">
            <span className="mini-tile-icon"><FiAward size={18} /></span>
            <span className="mini-tile-label">Certificados</span>
            <span className="mini-tile-value">{certificates.length}</span>
          </div>
        </div>
      </section>

      <div className="account-grid">
        <EditablePanel
          title="Dados pessoais"
          editLabel="Editar dados"
          action={updateProfile}
          submit="Salvar dados"
          view={
            <>
              <dl className="data-list">
                {contact.map(([label, v]) => (
                  <div key={label}><dt>{label}</dt><dd>{v || <span className="muted">Não informado</span>}</dd></div>
                ))}
              </dl>
              <p className="form-section">Endereço</p>
              <dl className="data-list">
                {address.map(([label, v]) => (
                  <div key={label}><dt>{label}</dt><dd>{v || <span className="muted">Não informado</span>}</dd></div>
                ))}
              </dl>
            </>
          }
        >
          <Field label="Nome completo" name="name" defaultValue={initial("name")} required />
          <div className="form-columns">
            <Field label="E-mail" name="email" type="email" defaultValue={initial("email")} required />
            <PhoneField label="Celular" name="cell" defaultValue={initial("cell") ?? undefined} />
            <PhoneField label="Telefone" name="phone" defaultValue={initial("phone") ?? undefined} />
          </div>
          <p className="form-section">Endereço</p>
          <div className="form-columns">
            <Field label="CEP" name="cep" defaultValue={initial("cep")} maxLength={12} />
            <Field label="Cidade" name="city" defaultValue={initial("city")} />
            <Field label="Bairro" name="district" defaultValue={initial("district")} />
          </div>
          <div className="form-columns address-columns">
            <Field label="Endereço" name="address" defaultValue={initial("address")} />
            <Field label="Número" name="addressNumber" defaultValue={initial("addressNumber")} maxLength={10} />
            <Field label="Complemento" name="complement" defaultValue={initial("complement")} />
          </div>
        </EditablePanel>

        <div className="account-side">
          <EditablePanel
            id="senha"
            title={<><FiLock size={15} /> Senha</>}
            editLabel="Trocar senha"
            action={changePassword}
            submit="Trocar senha"
            view={<p className="password-mask">••••••••<span className="muted">Clique no lápis para trocar a senha.</span></p>}
          >
            <Field label="Senha atual" name="currentPassword" type="password" autoComplete="current-password" required />
            <Field label="Nova senha (mínimo 6)" name="newPassword" type="password" autoComplete="new-password" minLength={6} required />
            <Field label="Confirme a nova senha" name="confirm" type="password" autoComplete="new-password" required />
          </EditablePanel>

          <section className="panel">
            <div className="panel-head">
              <h2>Certificados</h2>
              <span className="panel-chip">{certificates.length}</span>
            </div>
            {certificates.length === 0 ? (
              <p className="muted">Nenhum certificado emitido ainda. Ele aparece aqui quando você concluir um curso.</p>
            ) : (
              <ul className="cert-list">
                {certificates.map((c) => (
                  <li key={c.course.id}>
                    <span className="cert-icon"><FiAward size={16} /></span>
                    <span>
                      <strong>{c.course.title}</strong>
                      <small className="muted">
                        {[c.issuedAt ? `Emitido em ${new Date(c.issuedAt).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : "Emitido", c.course.workload].filter(Boolean).join(" · ")}
                      </small>
                    </span>
                    {c.available && (
                      <span className="cert-actions">
                        <a className="cert-download" href={`/certificados/${c.course.id}`} aria-label={`Baixar certificado de ${c.course.title}`}><FiDownload size={15} aria-hidden="true" /> Baixar</a>
                        {c.code && (
                          <>
                            <a className="cert-share" href={linkedinAddUrl({ course: c.course.title, code: c.code, issuedAt: c.issuedAt, url: `${base}/certificado/${c.code}` })} target="_blank" rel="noopener" aria-label={`Adicionar ${c.course.title} ao perfil do LinkedIn`}><FiLinkedin size={15} aria-hidden="true" /> LinkedIn</a>
                            <a className="cert-share" href={`/certificado/${c.code}`} target="_blank" aria-label={`Ver página pública do certificado de ${c.course.title}`}><FiExternalLink size={15} aria-hidden="true" /> Link</a>
                          </>
                        )}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
