"use client";

import { useActionState, useEffect, useState, type ReactNode } from "react";
import { FiEdit2, FiX } from "react-icons/fi";
import type { FormState } from "@/lib/actions";

type Props = {
  title: ReactNode;
  /** O que aparece fora da edição. */
  view: ReactNode;
  /** Campos do formulário, mostrados só ao clicar no lápis. */
  children: ReactNode;
  action: (state: FormState, form: FormData) => Promise<FormState>;
  submit: string;
  editLabel?: string;
  id?: string;
};

/** Painel que mostra os dados e só vira formulário ao clicar no lápis; volta à leitura depois de salvar. */
export function EditablePanel({ title, view, children, action, submit, editLabel = "Editar", id }: Props) {
  const [editing, setEditing] = useState(false);
  const [state, formAction, pending] = useActionState(action, {});
  const [notice, setNotice] = useState<string>();

  useEffect(() => {
    if (state.message) {
      setEditing(false);
      setNotice(state.message);
    }
  }, [state]);

  return (
    <section className="panel" id={id}>
      <div className="panel-head">
        <h2>{title}</h2>
        {editing ? (
          <button type="button" className="icon-btn" onClick={() => setEditing(false)} aria-label="Cancelar edição" title="Cancelar">
            <FiX size={16} />
          </button>
        ) : (
          <button type="button" className="icon-btn" onClick={() => { setNotice(undefined); setEditing(true); }} aria-label={editLabel} title={editLabel}>
            <FiEdit2 size={15} />
          </button>
        )}
      </div>
      {editing ? (
        <form action={formAction} className="form">
          {state.error && <p className="alert alert-error" role="alert">{state.error}</p>}
          {children}
          <div className="form-actions">
            <button className="button" disabled={pending}>{pending ? "Salvando..." : submit}</button>
            <button type="button" className="button ghost" onClick={() => setEditing(false)} disabled={pending}>Cancelar</button>
          </div>
        </form>
      ) : (
        <>
          {notice && <p className="alert alert-success" role="status">{notice}</p>}
          {view}
        </>
      )}
    </section>
  );
}
