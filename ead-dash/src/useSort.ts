import { useState } from "react";

export type Sort = { key: string; dir: "asc" | "desc" };
type Value = string | number | boolean | null | undefined;

const isEmpty = (v: Value) => v === null || v === undefined || v === "";

export function nextSort(current: Sort, key: string): Sort {
  return { key, dir: current.key === key && current.dir === "asc" ? "desc" : "asc" };
}

/** Ordena uma lista que já veio inteira. Valores vazios ficam sempre no fim. */
export function useSort<T>(rows: T[] | undefined, values: Record<string, (row: T) => Value>, initial: Sort) {
  const [sort, setSort] = useState(initial);
  const get = values[sort.key];
  const sorted = rows && [...rows].sort((a, b) => {
    const x = get(a), y = get(b);
    if (isEmpty(x) || isEmpty(y)) return Number(isEmpty(x)) - Number(isEmpty(y));
    const order = typeof x === "string" ? x.localeCompare(String(y), "pt-BR", { numeric: true, sensitivity: "base" }) : Number(x) - Number(y);
    return sort.dir === "asc" ? order : -order;
  });
  return { rows: sorted, sort, setSort };
}
