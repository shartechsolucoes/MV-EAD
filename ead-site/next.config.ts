import type { NextConfig } from "next";

const API_URL = process.env.API_URL ?? "http://127.0.0.1:3300";

const nextConfig: NextConfig = {
  // Permite um segundo servidor local sem disputar a pasta .next (ex.: NEXT_DIST_DIR=.next-preview).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Foto do perfil vai por server action: até 2 MB de imagem, com folga para o resto do formulário.
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  // Fotos dos cursos: o navegador pede ao site, que repassa à API (a API não fica exposta).
  async rewrites() {
    return [{ source: "/img/:id(\\d+)", destination: `${API_URL}/images/:id` }, { source: "/hotsite-img/:id(\\d+)/:kind(image|logo)", destination: `${API_URL}/hotsites/:id/:kind` }];
  },
};

export default nextConfig;
