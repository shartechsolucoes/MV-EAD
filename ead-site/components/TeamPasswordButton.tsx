"use client";

import { FiKey } from "react-icons/fi";
import { ActionForm } from "@/components/ActionForm";
import { RowDialog } from "@/components/RowDialog";
import { setTeamPassword } from "@/lib/actions";

/** Troca de senha de um aluno da equipe, numa janela. */
export function TeamPasswordButton({ studentId, name }: { studentId: number; name: string }) {
  return (
    <RowDialog button={<><FiKey size={15} /> Senha</>} label={`Trocar a senha de ${name}`} title="Trocar a senha">
      <p className="muted">Nova senha para <strong>{name}</strong>. Depois, passe a senha ao aluno.</p>
      <ActionForm action={setTeamPassword} submit="Salvar nova senha" hideOnSuccess>
        <input type="hidden" name="studentId" value={studentId} />
        <label className="field"><span>Nova senha (mínimo 6)</span><input name="password" type="password" autoComplete="new-password" minLength={6} maxLength={72} required /></label>
        <label className="field"><span>Confirme a nova senha</span><input name="confirm" type="password" autoComplete="new-password" required /></label>
      </ActionForm>
    </RowDialog>
  );
}
