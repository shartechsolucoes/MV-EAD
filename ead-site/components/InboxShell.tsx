"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

// No celular mostra só a lista em /mensagens e só a conversa nas outras rotas.
export function InboxShell({ side, children }: { side: ReactNode; children: ReactNode }) {
  const atIndex = usePathname() === "/mensagens";

  return (
    <div className={`inbox${atIndex ? " at-index" : " at-thread"}`}>
      <aside className="inbox-side" aria-label="Conversas">{side}</aside>
      <section className="inbox-pane">{children}</section>
    </div>
  );
}
