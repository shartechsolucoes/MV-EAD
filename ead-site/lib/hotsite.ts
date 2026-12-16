/** Endereço do hotsite a partir do título: "Venda de Planejados em 6 Passos" -> venda-de-planejados-em-6-passos */
export const slugify = (title: string) =>
  title.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export type ArtName = "planejados" | "marceneiro" | "gerente" | "colchao" | "esg";

const DEFAULT_COLOR = "#4152d9";

/** Tons da página a partir de uma cor só; a luminosidade é fixada para o texto branco continuar legível. */
export function tones(color: string | null) {
  const hex = color && /^#[0-9a-f]{6}$/i.test(color) ? color : DEFAULT_COLOR;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  const h = d === 0 ? 0 : 60 * (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4);
  const hsl = (sat: number, light: number) => `hsl(${Math.round(h)} ${Math.round(sat * 100)}% ${light}%)`;
  const mid = Math.min(Math.max(Math.round(l * 100), 30), 40);
  return { dark: hsl(Math.min(s, 0.65), 20), mid: hsl(Math.min(s, 0.8), mid), light: hsl(Math.min(s * 0.85, 0.55), 78), accent: "#ffe94d" };
}
