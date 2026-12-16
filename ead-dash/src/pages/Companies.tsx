import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useLoad } from "../useLoad";

type Company = { id: number; name: string; students: number; coordinators: { id: number; name: string }[] };

/** Empresas dos alunos. A importação cria uma por grafia do campo "loja"; aqui o admin junta, renomeia e confere. */
export function CompaniesPage() {
  const { data, error, reload, setError } = useLoad<{ companies: Company[] }>("/admin/companies");
  const [filter, setFilter] = useState("");
  const [saved, setSaved] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [merging, setMerging] = useState<number | null>(null);
  const companies = data?.companies ?? [];
  const shown = companies.filter((c) => c.name.toLowerCase().includes(filter.trim().toLowerCase()));

  async function run(action: () => Promise<unknown>, message: string) {
    try {
      setSaved("");
      await action();
      await reload();
      setEditing(null);
      setMerging(null);
      setSaved(message);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const name = String(new FormData(form).get("name")).trim();
    void run(() => api("/admin/companies", "POST", { name }), "Empresa criada.").then(() => form.reset());
  }

  return (
    <>
      <h1>Empresas{data && ` (${companies.length})`}</h1>
      <p className="muted">
        Cada aluno pode ficar ligado a uma empresa. O coordenador, marcado na ficha do aluno, acompanha pela área do aluno o progresso da equipe dele.
        Use "Juntar" quando a mesma empresa aparecer com nomes diferentes.
      </p>
      <form className="searchbar" onSubmit={create}>
        <input type="search" placeholder="Filtrar empresas" aria-label="Filtrar empresas" value={filter} onChange={(e) => setFilter(e.target.value)} />
        <input name="name" placeholder="Nome da nova empresa" aria-label="Nome da nova empresa" maxLength={200} required />
        <button className="button">Criar empresa</button>
      </form>
      {error && <p className="alert" role="alert">{error}</p>}
      {saved && <p className="alert ok" role="status">{saved}</p>}

      <div className="table-wrap">
        <table>
          <thead><tr><th>Empresa</th><th>Alunos</th><th>Coordenadores</th><th aria-label="Ações" /></tr></thead>
          <tbody>
            {shown.map((c) => (
              <tr key={c.id}>
                <td>
                  {editing === c.id ? (
                    <form className="inline-form" onSubmit={(e) => { e.preventDefault(); const name = String(new FormData(e.currentTarget).get("name")).trim(); void run(() => api(`/admin/companies/${c.id}`, "PATCH", { name }), "Nome alterado."); }}>
                      <input name="name" defaultValue={c.name} maxLength={200} required autoFocus aria-label="Nome da empresa" />
                      <button className="button small">Salvar</button>
                      <button type="button" className="button small ghost" onClick={() => setEditing(null)}>Cancelar</button>
                    </form>
                  ) : c.name}
                  {merging === c.id && (
                    <form className="inline-form" onSubmit={(e) => { e.preventDefault(); const intoId = Number(new FormData(e.currentTarget).get("intoId")); const into = companies.find((x) => x.id === intoId); if (into && confirm(`Mover os ${c.students} aluno(s) de "${c.name}" para "${into.name}" e apagar "${c.name}"?`)) void run(() => api(`/admin/companies/${c.id}/merge`, "POST", { intoId }), "Empresas juntadas."); }}>
                      <select name="intoId" required defaultValue="" aria-label="Juntar com">
                        <option value="" disabled>Juntar com...</option>
                        {companies.filter((x) => x.id !== c.id).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                      </select>
                      <button className="button small">Juntar</button>
                      <button type="button" className="button small ghost" onClick={() => setMerging(null)}>Cancelar</button>
                    </form>
                  )}
                </td>
                <td><Link to={`/contas?empresa=${c.id}`}>{c.students}</Link></td>
                <td>{c.coordinators.length ? c.coordinators.map((a, i) => <span key={a.id}>{i > 0 && ", "}<Link to={`/alunos/${a.id}`}>{a.name}</Link></span>) : <span className="muted">Nenhum</span>}</td>
                <td className="actions">
                  <button className="button small ghost" onClick={() => { setMerging(null); setEditing(c.id); }}>Renomear</button>
                  <button className="button small ghost" onClick={() => { setEditing(null); setMerging(c.id); }}>Juntar</button>
                  <button className="button small ghost" onClick={() => { if (confirm(`Apagar "${c.name}"? Os ${c.students} aluno(s) ficam sem empresa.`)) void run(() => api(`/admin/companies/${c.id}`, "DELETE"), "Empresa apagada."); }}>Apagar</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
