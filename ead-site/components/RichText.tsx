import sanitizeHtml from "sanitize-html";

// O conteúdo vem do banco antigo e pode ter scripts: só passam tags básicas e vídeos do Vimeo e YouTube.
function clean(html: string | null) {
  return sanitizeHtml(html ?? "", {
    allowedTags: [...sanitizeHtml.defaults.allowedTags, "iframe", "img"],
    allowedAttributes: {
      a: ["href", "target", "rel"],
      img: ["src", "alt"],
      iframe: ["src", "title", "allow", "allowfullscreen"],
    },
    allowedIframeHostnames: ["player.vimeo.com", "www.youtube.com"],
    transformTags: { a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer" }) },
  });
}

export function RichText({ html }: { html: string | null }) {
  return <div className="rich-text" dangerouslySetInnerHTML={{ __html: clean(html) }} />;
}

// Separa o primeiro vídeo do texto, para exibi-lo em destaque no topo da aula.
export function splitVideo(html: string | null) {
  const safe = clean(html);
  const video = safe.match(/<iframe[\s\S]*?<\/iframe>/i)?.[0] ?? null;
  return { video, text: video ? safe.replace(video, "") : safe };
}
