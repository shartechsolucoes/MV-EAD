import { FiChevronDown, FiChevronUp } from "react-icons/fi";
import { nextSort, type Sort } from "./useSort";

/** Cabeçalhos de tabela clicáveis: [chave, rótulo]. */
export function SortHeads({ columns, sort, onSort }: { columns: [key: string, label: string][]; sort: Sort; onSort: (sort: Sort) => void }) {
  return columns.map(([key, label]) => {
    const active = sort.key === key;
    const Icon = active && sort.dir === "desc" ? FiChevronDown : FiChevronUp;
    return (
      <th key={key} aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
        <button type="button" className={`sort-button${active ? " is-active" : ""}`} onClick={() => onSort(nextSort(sort, key))}>{label}<Icon size={13} aria-hidden="true" /></button>
      </th>
    );
  });
}
