// tone: pinta a célula no PDF (dentro ou fora da média).
export type Column<T> = { label: string; value: (row: T) => string; tone?: (row: T) => Tone };
export type Tone = "ok" | "bad" | "";

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Nomes e telefones vêm dos alunos: o apóstrofo impede que o Excel execute o texto como fórmula.
function cell(text: string) {
  const safe = /^\s*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

// Ponto e vírgula e BOM: abre certo no Excel em português.
export function toCsv<T>(columns: Column<T>[], rows: T[]) {
  const lines = [columns.map((c) => cell(c.label)), ...rows.map((r) => columns.map((c) => cell(c.value(r))))];
  return `\ufeff${lines.map((l) => l.join(";")).join("\r\n")}\r\n`;
}

export function exportCsv<T>(filename: string, columns: Column<T>[], rows: T[]) {
  download(new Blob([toCsv(columns, rows)], { type: "text/csv;charset=utf-8" }), filename);
}

// A biblioteca de PDF só é baixada quando alguém exporta.
export async function exportPdf<T>(filename: string, title: string, subtitle: string, columns: Column<T>[], rows: T[], wide?: { legend: string[][]; large?: boolean }, preview?: (url: string) => void, notes?: string[]) {
  // large: texto maior, para quem lê o relatório impresso ou na tela.
  const large = wide?.large;
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ orientation: "landscape", format: wide && !large ? "a3" : "a4" });
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  // Margem das bordas da folha; menor no relatório grande.
  const side = large ? 7 : 14;
  const top = large ? 11 : 18;
  const heading: string[] = doc.setFontSize(16).splitTextToSize(title, width - side * 2);
  doc.text(heading, side, top);
  const subtitleY = top + heading.length * 7;
  // O subtítulo quebra em quantas linhas precisar, e a tabela desce junto.
  const info: string[] = doc.setFontSize(large ? 11 : 10).splitTextToSize(subtitle, width - side * 2);
  doc.setTextColor(110).text(info, side, subtitleY);
  let startY = subtitleY + (info.length - 1) * (large ? 4.5 : 4.1) + (large ? 8 : 5);
  // Card com as regras de cálculo, entre os dados do relatório e a tabela.
  if (notes?.length) {
    const top = startY - (large ? 4 : 2);
    doc.setFont("helvetica", "normal").setFontSize(9);
    const items: string[][] = notes.map((text) => doc.splitTextToSize(text, width - side * 2 - 12));
    const boxHeight = 10 + items.reduce((sum, lines) => sum + lines.length * 4, 0);
    doc.setFillColor(244, 245, 254).setDrawColor(214, 218, 248).roundedRect(side, top, width - side * 2, boxHeight, 2.5, 2.5, "FD");
    doc.setFillColor(65, 82, 217).roundedRect(side, top, 1.6, boxHeight, 0.8, 0.8, "F");
    doc.setFont("helvetica", "bold").setFontSize(10).setTextColor(40, 48, 120).text("Como as notas são calculadas", side + 5, top + 5.5);
    doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(85, 89, 100);
    let y = top + 10.5;
    for (const lines of items) {
      doc.text("•", side + 5, y);
      doc.text(lines, side + 8.5, y);
      y += lines.length * 4;
    }
    startY = top + boxHeight + (large ? 8 : 5);
  }
  // No relatório grande, as colunas numeradas (as últimas) ganham o título "Notas por aula" acima da tabela.
  const first = large ? columns.length - wide.legend.length : -1;
  autoTable(doc, {
    startY,
    margin: { left: side, right: side, top: side + 4, bottom: side + 4 },
    head: [columns.map((c) => c.label)],
    // Relatório grande: grade fina, tudo centralizado menos o nome, e as notas em colunas iguais.
    ...(large && {
      theme: "grid" as const,
      columnStyles: Object.fromEntries(columns.map((_, i) => {
        if (i === 0) return [i, { cellWidth: 40, halign: "left" as const, fontStyle: "bold" as const }];
        if (i >= first) return [i, { halign: "center" as const, fontSize: 7.5, cellPadding: { top: 1.4, bottom: 1.4, left: 0.3, right: 0.3 }, cellWidth: (width - side * 2 - 138) / wide.legend.length }];
        return [i, { halign: "center" as const }];
      })),
    }),
    didParseCell: ({ section, column, row, cell }) => {
      const tone = section === "body" ? columns[column.index].tone?.(rows[row.index]) : "";
      if (!tone) return;
      cell.styles.fillColor = tone === "ok" ? [232, 243, 226] : [251, 228, 222];
      cell.styles.textColor = tone === "ok" ? [47, 83, 32] : [122, 44, 28];
      cell.styles.fontStyle = "bold";
    },
    didDrawCell: ({ section, column, cell }) => {
      if (section !== "head" || column.index !== first) return;
      doc.setFont("helvetica", "bold").setFontSize(11).setTextColor(0);
      doc.text("Notas por aula", (cell.x + width - side) / 2, cell.y - 1.2, { align: "center" });
    },
    body: rows.map((r) => columns.map((c) => c.value(r))),
    styles: wide ? { fontSize: large ? 8.5 : 7, cellPadding: large ? 1.4 : 1.2, valign: "middle", lineColor: [222, 224, 236], lineWidth: large ? 0.15 : 0 } : { fontSize: 8.5, cellPadding: 2 },
    headStyles: { fillColor: [65, 82, 217], halign: large ? "center" : "left" },
    alternateRowStyles: { fillColor: [244, 245, 254] },
  });
  // Tabela larga: as aulas viram números na tabela, e os nomes vão na legenda.
  if (wide) {
    doc.addPage();
    doc.setFontSize(14).setTextColor(0).text("Legenda das aulas", side, top);
    autoTable(doc, { startY: top + 5, margin: { left: side, right: side }, head: [["Nº", "Módulo", "Aula"]], body: wide.legend, styles: { fontSize: 9, cellPadding: large ? 1.3 : 1.6 }, headStyles: { fillColor: [65, 82, 217] } });
  }
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(8).setTextColor(130).text(`Página ${i} de ${pages}`, width - side, height - (large ? 4 : 7), { align: "right" });
  }
  if (preview) preview(URL.createObjectURL(doc.output("blob")));
  else download(doc.output("blob"), filename);
}
