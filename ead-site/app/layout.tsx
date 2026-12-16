import type { Metadata } from "next";
import { ORGANIZATION_LD } from "@/lib/brand";
import "./globals.css";

export const metadata: Metadata = {
  title: "EAD Móveis de Valor",
  description: "Área do aluno",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ORGANIZATION_LD) }} />
        {children}
      </body>
    </html>
  );
}
