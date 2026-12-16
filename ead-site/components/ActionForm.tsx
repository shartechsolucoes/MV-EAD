"use client";

import { useActionState, type ReactNode } from "react";
import type { FormState } from "@/lib/actions";

type Props = {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  submit: string;
  children: ReactNode;
  hideOnSuccess?: boolean;
};

export function ActionForm({ action, submit, children, hideOnSuccess }: Props) {
  const [state, formAction, pending] = useActionState(action, {});

  return (
    <form action={formAction} className="form">
      {state.error && <p className="alert alert-error" role="alert">{state.error}</p>}
      {state.message && <p className="alert alert-success" role="status">{state.message}</p>}
      {!(hideOnSuccess && state.message) && (
        <>
          {children}
          <button className="button" disabled={pending}>{pending ? "Enviando..." : submit}</button>
        </>
      )}
    </form>
  );
}
