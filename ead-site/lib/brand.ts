// Logo oficial, servida pelo site da Móveis de Valor.
export const LOGO_URL = "https://www.moveisdevalor.com.br/assets/logo-moveis-de-valor.png";

export const MAIN_SITE = "https://www.moveisdevalor.com.br";

export const SOCIAL = [
  { label: "Instagram", url: "https://www.instagram.com/moveisdevalor/" },
  { label: "Facebook", url: "https://www.facebook.com/MoveisdeValor" },
  { label: "YouTube", url: "https://www.youtube.com/user/moveisdevalor" },
  { label: "LinkedIn", url: "https://www.linkedin.com/company/revistamoveisdevalor/" },
];

/** Mesma empresa do site principal, para o Google ligar os dois. */
export const ORGANIZATION_LD = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Móveis de Valor",
  url: MAIN_SITE,
  logo: LOGO_URL,
  sameAs: SOCIAL.map((s) => s.url),
};
