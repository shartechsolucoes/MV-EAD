import JoditEditor from "jodit-react";
import { useMemo, useState } from "react";

type Props = { name: string; defaultValue?: string; rows?: number };

// Jodit mantém o HTML como está (vídeo em iframe, tabela, estilos). "Vídeo" aceita link do YouTube/Vimeo ou código de incorporação.
export function HtmlEditor({ name, defaultValue = "", rows = 6 }: Props) {
  const [html, setHtml] = useState(defaultValue);

  const config = useMemo(
    () => ({
      language: "pt_br",
      height: Math.max(260, rows * 60),
      toolbarAdaptive: false,
      askBeforePasteHTML: false,
      askBeforePasteFromWord: false,
      defaultActionOnPaste: "insert_clear_html" as const,
      cleanHTML: { fillEmptyParagraph: false },
      buttons: [
        "video", "image", "link", "|",
        "bold", "italic", "underline", "|",
        "paragraph", "ul", "ol", "align", "|",
        "table", "hr", "|",
        "undo", "redo", "|",
        "source", "fullsize",
      ],
    }),
    [rows],
  );

  return (
    <div className="html-editor">
      <JoditEditor value={defaultValue} config={config} onBlur={setHtml} onChange={setHtml} />
      <input type="hidden" name={name} value={html} />
    </div>
  );
}
