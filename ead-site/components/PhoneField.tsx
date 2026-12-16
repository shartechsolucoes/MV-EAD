"use client";

import { formatPhone, maskPhone } from "@/lib/phone";

/** Campo de telefone com máscara (35) 99999-9999 enquanto digita. */
export function PhoneField({ label, name, defaultValue, autoComplete }: { label: string; name: string; defaultValue?: string; autoComplete?: string }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input
        name={name}
        type="tel"
        inputMode="numeric"
        autoComplete={autoComplete}
        maxLength={15}
        placeholder="(00) 00000-0000"
        defaultValue={maskPhone(formatPhone(defaultValue ?? ""))}
        onInput={(e) => { e.currentTarget.value = maskPhone(e.currentTarget.value); }}
      />
    </label>
  );
}
