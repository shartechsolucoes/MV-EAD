"use client";

import { useActionState, useState } from "react";
import { FiEye, FiEyeOff } from "react-icons/fi";
import { login } from "@/lib/actions";

export function LoginForm() {
  const [state, formAction, pending] = useActionState(login, {});
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form action={formAction} className="signin-fields">
      {state.error && <p className="alert alert-error" role="alert">{state.error}</p>}
      <input className="signin-input" name="login" placeholder="E-mail ou usuário" aria-label="E-mail ou usuário" autoComplete="username" required />
      <div className="signin-password">
        <input className="signin-input" name="password" type={showPassword ? "text" : "password"} placeholder="Senha" aria-label="Senha" autoComplete="current-password" required />
        <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}>
          {showPassword ? <FiEyeOff /> : <FiEye />}
        </button>
      </div>
      <button className="signin-submit" disabled={pending}>{pending ? "Entrando..." : "Entrar"}</button>
    </form>
  );
}
