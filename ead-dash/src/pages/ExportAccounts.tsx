import { useState } from "react";
import { formatPhone } from "../phone";
import { FiDownload } from "react-icons/fi";
import { api } from "../api";
import { exportCsv, exportPdf, type Column } from "../export";
import type { Profile } from "../ProfileFields";

type Row = Profile & {
  id: number;
  name: string;
  email: string | null;
  username: string;
  active: boolean;
  accountTypeId: number;
  lastLoginAt: string | null;
  createdAt: string;
};

const REFERRAL: Record<string, string> = { S: "Site", E: "E-mail", T: "Telefone", A: "Amigo" };
const date = (value: string | null, timeZone = "America/Sao_Paulo") => (value ? new Date(value).toLocaleDateString("pt-BR", { timeZone }) : "");
// Nascimento é só data: em UTC não volta um dia.
const birthday = (r: Row) => date(r.birthday, "UTC");
const sex = (r: Row) => (r.sex === 1 ? "Feminino" : r.sex === 2 ? "Masculino" : "");
const referral = (r: Row) => REFERRAL[r.referralSource ?? ""] ?? r.referralSource ?? "";
const lines = (...items: (string | false | null)[]) => items.filter(Boolean).join("\n");

// Exporta todos os registros do filtro atual, não só a página da tela.
export function ExportAccounts({ filename, title, filters, typeName }: { filename: string; title: string; filters: Record<string, string>; typeName: (id: number) => string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function all() {
    const rows: Row[] = [];
    for (let page = 1; ; page++) {
      const query = new URLSearchParams({ ...filters, page: String(page), pageSize: "100" });
      const data = await api<{ total: number; students: Row[] }>(`/admin/students?${query}`);
      rows.push(...data.students);
      if (!data.students.length || rows.length >= data.total) return rows;
    }
  }

  // CSV: um campo por coluna.
  const csv: Column<Row>[] = [
    { label: "Nome", value: (r) => r.name },
    { label: "Usuário", value: (r) => r.username },
    { label: "Tipo", value: (r) => typeName(r.accountTypeId) },
    { label: "E-mail", value: (r) => r.email ?? "" },
    { label: "Telefone", value: (r) => formatPhone(r.phone) ?? "" },
    { label: "Celular", value: (r) => formatPhone(r.cell) ?? "" },
    { label: "CPF", value: (r) => r.cpf ?? "" },
    { label: "Sexo", value: sex },
    { label: "Nascimento", value: birthday },
    { label: "CEP", value: (r) => r.cep ?? "" },
    { label: "Endereço", value: (r) => r.address ?? "" },
    { label: "Número", value: (r) => r.addressNumber ?? "" },
    { label: "Complemento", value: (r) => r.complement ?? "" },
    { label: "Bairro", value: (r) => r.district ?? "" },
    { label: "Cidade", value: (r) => r.city ?? "" },
    { label: "UF", value: (r) => r.stateId ?? "" },
    { label: "Empresa", value: (r) => r.store ?? "" },
    { label: "Como conheceu", value: referral },
    { label: "Cadastro", value: (r) => date(r.createdAt) },
    { label: "Último acesso", value: (r) => date(r.lastLoginAt) },
    { label: "Situação", value: (r) => (r.active ? "Ativo" : "Inativo") },
  ];

  // PDF: os mesmos dados agrupados, para caber na folha.
  const pdf: Column<Row>[] = [
    { label: "Conta", value: (r) => lines(r.name || "(sem nome)", `Usuário: ${r.username}`, typeName(r.accountTypeId)) },
    { label: "Contato", value: (r) => lines(r.email, r.phone && `Tel.: ${formatPhone(r.phone)}`, r.cell && `Cel.: ${formatPhone(r.cell)}`) },
    { label: "Dados pessoais", value: (r) => lines(r.cpf && `CPF: ${r.cpf}`, sex(r), r.birthday && `Nasc.: ${birthday(r)}`) },
    { label: "Endereço", value: (r) => lines([r.address, r.addressNumber, r.complement].filter(Boolean).join(", "), r.district, [r.city, r.stateId].filter(Boolean).join("/"), r.cep && `CEP: ${r.cep}`) },
    { label: "Empresa", value: (r) => lines(r.store, referral(r) && `Conheceu por: ${referral(r)}`) },
    { label: "Situação", value: (r) => lines(r.active ? "Ativo" : "Inativo", `Cadastro: ${date(r.createdAt)}`, r.lastLoginAt ? `Acesso: ${date(r.lastLoginAt)}` : "Nunca entrou") },
  ];

  async function run(format: "csv" | "pdf") {
    setBusy(true);
    setError("");
    try {
      const rows = await all();
      if (format === "csv") return exportCsv(`${filename}.csv`, csv, rows);
      const info = [`${rows.length} registro(s)`, filters.search && `Busca: ${filters.search}`, filters.store && `Empresa: ${filters.store}`, filters.typeId && `Tipo: ${typeName(Number(filters.typeId))}`, `Gerado em ${new Date().toLocaleDateString("pt-BR")}`];
      await exportPdf(`${filename}.pdf`, title, info.filter(Boolean).join(" | "), pdf, rows);
    } catch (e) {
      setError((e as Error).message || "Não foi possível exportar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="actions">
      {error && <span className="alert" role="alert">{error}</span>}
      {busy && <span className="muted" role="status">Gerando...</span>}
      <button type="button" className="button small ghost" disabled={busy} onClick={() => run("csv")}><FiDownload aria-hidden="true" /> Exportar CSV</button>
      <button type="button" className="button small ghost" disabled={busy} onClick={() => run("pdf")}><FiDownload aria-hidden="true" /> Exportar PDF</button>
    </div>
  );
}
