import { MAIN_SITE, SOCIAL } from "@/lib/brand";

/** Rodapé com links para o site principal e as redes da Móveis de Valor. */
export function SiteFooter() {
  return (
    <footer className="site-footer">
      <a href={MAIN_SITE}>moveisdevalor.com.br</a>
      <nav aria-label="Redes sociais">
        {SOCIAL.map((s) => (
          <a key={s.url} href={s.url} target="_blank" rel="noopener">{s.label}</a>
        ))}
      </nav>
      <span>© {new Date().getFullYear()} Móveis de Valor</span>
    </footer>
  );
}
