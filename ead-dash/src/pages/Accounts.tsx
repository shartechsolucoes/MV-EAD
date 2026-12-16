import { useState, type FormEvent } from "react";
import { RoleBadge, isStaff } from "../RoleBadge";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { SortHeads } from "../SortTh";
import { Avatar } from "../Avatar";
import { EmailLink, PhoneLink } from "../Contact";
import { ProfileFields, StoreList, profileBody } from "../ProfileFields";
import { useLoad } from "../useLoad";
import { type Sort } from "../useSort";
import { ExportAccounts } from "./ExportAccounts";

type AccountType = { id: number; name: string };
type Account = {
  id: number;
  imageId: number | null;
  name: string;
  email: string | null;
  username: string;
  duplicateUsername?: boolean;
  cell: string | null;
  store: string | null;
  accountTypeId: number;
  coordinator?: boolean;
  active: boolean;
  lastLoginAt: string | null;
  createdAt: string;
};

const day = (value: string | null) => (value ? new Date(value).toLocaleDateString("pt-BR") : "-");

export function useTypes() {
  const { data } = useLoad<{ types: AccountType[] }>("/admin/account-types");
  const types = data?.types ?? [];
  const typeName = (id: number) => types.find((t) => t.id === id)?.name ?? String(id);
  return { types, typeName };
}

export function AccountsPage() {
  const navigate = useNavigate();
  const { types, typeName } = useTypes();
  const [search, setSearch] = useState("");
  const [typeId, setTypeId] = useState("");
  const [store, setStore] = useState("");
  // Vindo da tela de Empresas: lista só os alunos daquela empresa.
  const [params, setParams] = useSearchParams();
  const companyId = params.get("empresa") ?? "";
  const dup = params.get("repetidos") === "1";
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<Sort>({ key: "name", dir: "asc" });
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState("");
  const query = new URLSearchParams({ page: String(page), sort: sort.key, dir: sort.dir, ...(search ? { search } : {}), ...(typeId ? { typeId } : {}), ...(store ? { store } : {}), ...(companyId ? { companyId } : {}), ...(dup ? { dup: "1" } : {}) });
  const { data, error } = useLoad<{ total: number; pageSize: number; duplicates: number; students: Account[] }>(`/admin/students?${query}`);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  function filter(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setPage(1);
    setSearch(String(f.get("q")).trim());
    setTypeId(String(f.get("typeId")));
    setStore(String(f.get("store")).trim());
  }

  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const text = (key: string) => String(f.get(key)).trim();
    try {
      setFormError("");
      const { account } = await api<{ account: Account }>("/admin/accounts", "POST", {
        name: text("name"),
        email: text("email"),
        ...(text("username") ? { username: text("username") } : {}),
        ...profileBody(f),
        accountTypeId: Number(f.get("accountTypeId")),
        password: f.get("password"),
      });
      navigate(`/alunos/${account.id}`);
    } catch (err) {
      setFormError((err as Error).message);
    }
  }

  return (
    <>
      <h1>Contas{data && ` (${data.total})`}</h1>
      {companyId && <p className="muted">Mostrando só os alunos de uma empresa. <button type="button" className="button small ghost" onClick={() => setParams({})}>Ver todas</button></p>}
      {dup ? (
        <p className="muted">Mostrando só contas com usuário repetido. Essas contas só conseguem entrar pelo e-mail: troque o usuário ou desative a duplicada. <button type="button" className="button small ghost" onClick={() => { setPage(1); setParams({}); }}>Ver todas</button></p>
      ) : data && data.duplicates > 0 ? (
        <p className="alert" role="status">{data.duplicates} {data.duplicates === 1 ? "usuário está repetido" : "usuários estão repetidos"} em mais de uma conta. <button type="button" className="button small ghost" onClick={() => { setPage(1); setParams({ repetidos: "1" }); }}>Ver contas</button></p>
      ) : null}
      <form className="searchbar" onSubmit={filter}>
        <input name="q" placeholder="Nome, e-mail, usuário ou CPF" aria-label="Buscar" />
        <input name="store" type="search" list="account-stores" placeholder="Empresa / loja" aria-label="Filtrar por empresa" />
        <StoreList id="account-stores" />
        <select name="typeId" aria-label="Tipo de conta" defaultValue="">
          <option value="">Todos os tipos</option>
          {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <button className="button">Buscar</button>
        <button type="button" className="button ghost" onClick={() => setCreating(!creating)}>{creating ? "Cancelar" : "Nova conta"}</button>
      </form>

      {creating && (
        <form className="card form" onSubmit={create}>
          <h2>Nova conta</h2>
          {formError && <p className="alert" role="alert">{formError}</p>}
          <div className="columns">
            <label className="field"><span>Nome</span><input name="name" required /></label>
            <label className="field"><span>E-mail</span><input name="email" type="email" required /></label>
            <label className="field"><span>Usuário (opcional)</span><input name="username" placeholder="Usa o e-mail se vazio" /></label>
            <label className="field">
              <span>Tipo</span>
              <select name="accountTypeId" required defaultValue="">
                <option value="" disabled>Selecione</option>
                {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </label>
            <label className="field"><span>Senha</span><input name="password" type="password" minLength={6} autoComplete="new-password" required /></label>
          </div>
          <h3>Dados pessoais</h3>
          <ProfileFields />
          <button className="button">Criar conta</button>
        </form>
      )}

      {error && <p className="alert" role="alert">{error}</p>}
      <ExportAccounts filename="contas" title="Contas" typeName={typeName} filters={{ sort: sort.key, dir: sort.dir, ...(search ? { search } : {}), ...(typeId ? { typeId } : {}), ...(store ? { store } : {}), ...(companyId ? { companyId } : {}) }} />
      <div className="table-wrap">
        <table>
          <thead><tr><SortHeads columns={[["name", "Nome"], ["type", "Tipo"], ["email", "E-mail"], ["cell", "Celular"], ["store", "Empresa"], ["createdAt", "Cadastro"], ["lastLoginAt", "Último acesso"], ["active", "Situação"]]} sort={sort} onSort={(s) => { setPage(1); setSort(s); }} /></tr></thead>
          <tbody>
            {data?.students.map((a) => (
              <tr key={a.id} className={isStaff(a) ? "is-staff" : undefined}>
                <td><span className="person"><Avatar name={a.name} imageId={a.imageId} /><Link to={`/alunos/${a.id}`}>{a.name || "(sem nome)"}</Link><RoleBadge accountTypeId={a.accountTypeId} coordinator={a.coordinator} />{a.duplicateUsername && <span className="role-badge is-dup" title={`O usuário "${a.username}" está em mais de uma conta`}>Usuário repetido: {a.username}</span>}</span></td>
                <td>{typeName(a.accountTypeId)}</td>
                <td><EmailLink email={a.email} /></td>
                <td><PhoneLink phone={a.cell} /></td>
                <td>{a.store}</td>
                <td>{day(a.createdAt)}</td>
                <td>{day(a.lastLoginAt)}</td>
                <td>{a.active ? "Ativo" : "Inativo"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="pager">
        <button className="button small" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</button>
        <span>Página {page} de {pages}</span>
        <button className="button small" disabled={page >= pages} onClick={() => setPage(page + 1)}>Próxima</button>
      </div>
    </>
  );
}

// Tipo de conta e nova senha, mostrado na ficha da conta.
export function AccessCard({ accountId, accountTypeId, onSaved }: { accountId: number; accountTypeId: number; onSaved: (message: string) => Promise<void> }) {
  const { types } = useTypes();
  const [typeId, setTypeId] = useState(accountTypeId);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = { ...(typeId !== accountTypeId ? { accountTypeId: typeId } : {}), ...(password ? { password } : {}) };
    if (!Object.keys(body).length) return setError("Nada para alterar.");
    try {
      setError("");
      await api(`/admin/accounts/${accountId}/access`, "PATCH", body);
      setPassword("");
      await onSaved("Acesso atualizado.");
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <form className="card form" onSubmit={save}>
      <h2>Acesso</h2>
      {error && <p className="alert" role="alert">{error}</p>}
      <div className="columns">
        <label className="field">
          <span>Tipo de conta</span>
          <select value={typeId} onChange={(e) => setTypeId(Number(e.target.value))}>
            {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Nova senha</span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={6} autoComplete="new-password" placeholder="Deixe vazio para manter" />
        </label>
      </div>
      <button className="button">Salvar acesso</button>
    </form>
  );
}
