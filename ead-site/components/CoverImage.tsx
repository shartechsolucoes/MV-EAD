"use client";

import { useState } from "react";

/** Foto do curso; se não carregar, some e deixa aparecer o degradê com ícone que fica por baixo. */
export function CoverImage({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} />;
}
