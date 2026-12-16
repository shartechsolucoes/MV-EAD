import { useState, type FormEvent } from "react";
import { api } from "../api";

/** Troca da senha do próprio admin logado. */
export function MyPasswordPage() {
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    setError("");
    setSaved("");
    if (f.get("newPassword") !== f.get("confirm")) return setError("A confirmação não confere com a nova senha.");
    setBusy(true);
    try {
      await api("/me/password", "POST", { currentPassword: f.get("currentPassword"), newPassword: f.get("newPassword") });
      form.reset();
      setSaved("Senha alterada.");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1>Minha senha</h1>
      <form className="card form" onSubmit={submit} style={{ maxWidth: 480 }}>
        {error && <p className="alert" role="alert">{error}</p>}
        {saved && <p className="alert ok" role="status">{saved}</p>}
        <label className="field"><span>Senha atual</span><input name="currentPassword" type="password" autoComplete="current-password" required /></label>
        <label className="field"><span>Nova senha (mínimo 6)</span><input name="newPassword" type="password" autoComplete="new-password" minLength={6} maxLength={72} required /></label>
        <label className="field"><span>Confirme a nova senha</span><input name="confirm" type="password" autoComplete="new-password" required /></label>
        <button className="button" disabled={busy}>{busy ? "Salvando..." : "Trocar senha"}</button>
      </form>
    </>
  );
}
