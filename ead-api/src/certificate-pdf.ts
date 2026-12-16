import PDFDocument from "pdfkit";

export type CertificateData = {
  student: string;
  course: string;
  workload: string;
  issuedAt: Date | null;
  title: string;
  intro: string;
  body: string;
  color: string;
  signatures: { name: string | null; role: string | null; image: Buffer | null }[];
  background: Buffer | null;
  logo: Buffer | null;
};

// A4 deitado, em pontos.
const W = 841.89;
const H = 595.28;
const INK = "#22263a";
const MUTED = "#5b6075";

export function certificatePdf(data: CertificateData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 0, info: { Title: `${data.title} - ${data.course}`, Author: "Móveis de Valor" } });
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    // Texto centralizado que nunca passa da altura dada: assim o certificado fica sempre em uma página.
    const center = (text: string, y: number, font: string, size: number, color: string, height: number, width = 640) =>
      doc.font(font).fontSize(size).fillColor(color).text(text, (W - width) / 2, y, { width, height, align: "center", ellipsis: true, lineGap: 3 });
    const image = (file: Buffer, x: number, y: number, w: number, h: number) => doc.image(file, x, y, { fit: [w, h], align: "center", valign: "center" });

    try {
      if (data.background) doc.image(data.background, 0, 0, { cover: [W, H], align: "center", valign: "center" });
      else {
        doc.rect(0, 0, W, H).fill("#ffffff");
        doc.rect(0, 0, W, 14).fill(data.color);
        doc.rect(0, H - 14, W, 14).fill(data.color);
        doc.lineWidth(1.2).strokeColor(data.color).rect(30, 32, W - 60, H - 64).stroke();
        doc.lineWidth(0.5).strokeOpacity(0.5).rect(36, 38, W - 72, H - 76).stroke().strokeOpacity(1);
      }

      if (data.logo) image(data.logo, (W - 240) / 2, 54, 240, 58);
      else center("Móveis de Valor", 72, "Helvetica-Bold", 20, data.color, 30);

      center(data.title, 130, "Times-Bold", 38, data.color, 50, 700);
      center(data.intro, 193, "Helvetica", 14, MUTED, 40);

      // Nome longo diminui até caber em uma linha.
      let size = 36;
      doc.font("Times-BoldItalic");
      while (size > 16 && doc.fontSize(size).widthOfString(data.student) > 640) size -= 1;
      center(data.student, 222 + (36 - size) / 2, "Times-BoldItalic", size, INK, 48);
      doc.lineWidth(0.8).strokeColor(data.color).moveTo(W / 2 - 190, 270).lineTo(W / 2 + 190, 270).stroke();

      center(data.body.replaceAll("{curso}", data.course).replaceAll("{aluno}", data.student), 286, "Helvetica", 15, INK, 80, 620);
      const details = [
        data.workload && `Carga horária: ${data.workload}`,
        data.issuedAt && `Emitido em ${data.issuedAt.toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" })}`,
      ].filter(Boolean);
      if (details.length) center(details.join("   |   "), 378, "Helvetica", 12, MUTED, 20);

      const signatures = data.signatures.filter((s) => s.name || s.image);
      const width = 230;
      signatures.forEach((s, i) => {
        const middle = signatures.length === 1 ? W / 2 : i === 0 ? W / 2 - 160 : W / 2 + 160;
        const x = middle - width / 2;
        if (s.image) image(s.image, x + 25, 418, width - 50, 58);
        doc.lineWidth(0.8).strokeColor(MUTED).moveTo(x, 480).lineTo(x + width, 480).stroke();
        if (s.name) doc.font("Helvetica-Bold").fontSize(12).fillColor(INK).text(s.name, x, 487, { width, height: 16, align: "center", ellipsis: true });
        if (s.role) doc.font("Helvetica").fontSize(10.5).fillColor(MUTED).text(s.role, x, 503, { width, height: 14, align: "center", ellipsis: true });
      });
      doc.end();
    } catch (error) {
      reject(error as Error);
    }
  });
}
