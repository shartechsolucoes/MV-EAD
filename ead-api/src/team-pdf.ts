import PDFDocument from "pdfkit";

export type TeamReport = {
  company: { name: string };
  course: { title: string; average: number };
  students: {
    name: string; lastLoginAt: Date | null; certificate: boolean; started: boolean; progress: number; completedLessons: number; totalLessons: number;
    belowAverage: number; assessmentsDone: number; assessmentsTotal: number; average: number | null;
    modules: { title: string; lessons: { title: string; completed: boolean; bestGrade: number | null; passingGrade: number; hasAssessment: boolean }[] }[];
  }[];
};

// A4 em pé, em pontos.
const W = 595.28;
const H = 841.89;
const M = 40;
const INK = "#1b1d2a";
const MUTED = "#666b7a";
const LINE = "#e4e6ec";
const PRIMARY = "#4152d9";
const OK = "#1f6b42";
const LOW = "#9b2226";

const day = (v: Date | null) => (v ? v.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "Nunca");
const num = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const status = (s: TeamReport["students"][number]) => (s.certificate ? "Certificado" : s.started ? "Em andamento" : "Não começou");

/** Relatório da equipe do coordenador: resumo, tabela por aluno e o detalhe aula a aula. */
/** single: nome do aluno quando o relatório é de um só; aí vai direto para o detalhe, sem resumo da equipe. */
export function teamPdf(data: TeamReport, single?: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: M, bufferPages: true, info: { Title: `Minha equipe - ${data.course.title}`, Author: "Móveis de Valor" } });
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const bottom = H - M - 20;
    const ensure = (height: number) => { if (doc.y + height > bottom) doc.addPage(); };

    // Cabeçalho
    doc.font("Helvetica-Bold").fontSize(18).fillColor(INK).text(single ? `Relatório do aluno` : "Relatório da equipe", M, M);
    doc.font("Helvetica").fontSize(10.5).fillColor(MUTED)
      .text(`Empresa: ${data.company.name}`)
      .text(`Curso: ${data.course.title}${data.course.average > 0 ? ` · média para certificado: ${num(data.course.average)}` : ""}`)
      .text(`Gerado em ${new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}`);
    doc.moveDown(1);
    const total = data.students.length;

    if (!single) {
    // Resumo em quatro blocos
    const stats: [string, string][] = [
      [String(total), "alunos"],
      [`${total ? Math.round(data.students.reduce((s, a) => s + a.progress, 0) / total) : 0}%`, "progresso médio"],
      [String(data.students.filter((s) => !s.started).length), "não começaram"],
      [String(data.students.filter((s) => s.certificate).length), "com certificado"],
    ];
    const boxW = (W - 2 * M - 3 * 10) / 4;
    const top = doc.y;
    stats.forEach(([value, label], i) => {
      const x = M + i * (boxW + 10);
      doc.roundedRect(x, top, boxW, 52, 6).lineWidth(1).strokeColor(LINE).stroke();
      doc.font("Helvetica-Bold").fontSize(17).fillColor(INK).text(value, x + 10, top + 9, { width: boxW - 20 });
      doc.font("Helvetica").fontSize(9).fillColor(MUTED).text(label, x + 10, top + 32, { width: boxW - 20 });
    });
    doc.y = top + 70;

    // Tabela por aluno
    const cols = [
      { title: "Aluno", w: 150 }, { title: "Situação", w: 72 }, { title: "Progresso", w: 88 }, { title: "Aulas", w: 42 },
      { title: "Avaliações", w: 56 }, { title: "Média", w: 40 }, { title: "Último acesso", w: 67 },
    ];
    const head = () => {
      let x = M;
      const y = doc.y;
      doc.rect(M, y, W - 2 * M, 18).fill("#eceefc");
      doc.font("Helvetica-Bold").fontSize(8.5).fillColor(PRIMARY);
      for (const c of cols) { doc.text(c.title, x + 4, y + 5, { width: c.w - 8, lineBreak: false }); x += c.w; }
      doc.y = y + 18;
    };
    doc.font("Helvetica-Bold").fontSize(12).fillColor(INK).text("Alunos", M);
    doc.moveDown(0.4);
    head();
    if (!total) doc.font("Helvetica").fontSize(9.5).fillColor(MUTED).text("Nenhum aluno da sua empresa tem acesso a este curso.", M + 4, doc.y + 6);
    for (const s of data.students) {
      if (doc.y + 22 > bottom) { doc.addPage(); head(); }
      const y = doc.y;
      let x = M;
      const cell = (text: string, w: number, color = INK, bold = false) => {
        doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(8.5).fillColor(color).text(text, x + 4, y + 6, { width: w - 8, height: 11, ellipsis: true, lineBreak: false });
        x += w;
      };
      cell(s.name, cols[0].w, INK, true);
      cell(status(s), cols[1].w, s.certificate ? OK : s.started ? INK : MUTED);
      // Barra de progresso com o número ao lado.
      doc.roundedRect(x + 4, y + 8, 46, 5, 2.5).fill(LINE);
      if (s.progress > 0) doc.roundedRect(x + 4, y + 8, Math.max(5, 46 * s.progress / 100), 5, 2.5).fill(PRIMARY);
      doc.font("Helvetica").fontSize(8.5).fillColor(INK).text(`${s.progress}%`, x + 54, y + 6, { width: 30, lineBreak: false });
      x += cols[2].w;
      cell(`${s.completedLessons}/${s.totalLessons}`, cols[3].w);
      cell(`${s.assessmentsDone}/${s.assessmentsTotal}`, cols[4].w, s.belowAverage ? LOW : INK);
      cell(s.average === null ? "–" : num(s.average), cols[5].w);
      cell(day(s.lastLoginAt), cols[6].w, MUTED);
      doc.moveTo(M, y + 22).lineTo(W - M, y + 22).lineWidth(0.5).strokeColor(LINE).stroke();
      doc.y = y + 22;
    }
    doc.font("Helvetica").fontSize(8).fillColor(MUTED).text("Avaliações em vermelho: o aluno tem nota abaixo da média em alguma aula.", M, doc.y + 6);

    }

    // Detalhe aula a aula, um aluno por bloco.
    if (total) {
      if (!single) {
        doc.addPage();
        doc.font("Helvetica-Bold").fontSize(12).fillColor(INK).text("Detalhe por aluno", M, M);
      }
      for (const s of data.students) {
        ensure(60);
        doc.moveDown(0.8);
        doc.font("Helvetica-Bold").fontSize(10.5).fillColor(INK).text(s.name, M);
        doc.font("Helvetica").fontSize(8.5).fillColor(MUTED).text(`${status(s)} · ${s.progress}% · ${s.completedLessons}/${s.totalLessons} aulas · média ${s.average === null ? "–" : num(s.average)} · último acesso ${day(s.lastLoginAt)}`);
        doc.moveDown(0.3);
        for (const m of s.modules) {
          ensure(26);
          doc.font("Helvetica-Bold").fontSize(8.5).fillColor(PRIMARY).text(m.title, M + 6);
          doc.y += 2;
          for (const l of m.lessons) {
            ensure(13);
            const y = doc.y;
            // Marca desenhada: círculo verde com visto (concluída) ou só o contorno (pendente).
            if (l.completed) {
              doc.circle(M + 15, y + 5, 4).fill(OK);
              doc.moveTo(M + 13, y + 5).lineTo(M + 14.6, y + 6.6).lineTo(M + 17.2, y + 3.6).lineWidth(1).strokeColor("#ffffff").stroke();
            } else doc.circle(M + 15, y + 5, 3.6).lineWidth(0.8).strokeColor("#b9bdc9").stroke();
            doc.font("Helvetica").fontSize(8.5).fillColor(l.completed ? INK : MUTED).text(l.title, M + 22, y, { width: 380, height: 11, ellipsis: true, lineBreak: false });
            if (l.hasAssessment) {
              const low = l.bestGrade !== null && l.bestGrade < l.passingGrade;
              doc.font(low ? "Helvetica-Bold" : "Helvetica").fillColor(low ? LOW : MUTED)
                .text(l.bestGrade === null ? "sem avaliação" : `nota ${num(l.bestGrade)}`, W - M - 100, y, { width: 100, align: "right", lineBreak: false });
            }
            doc.y = y + 12;
          }
        }
      }
    }

    // Rodapé com a numeração das páginas.
    const range = doc.bufferedPageRange();
    for (let i = 0; i < range.count; i++) {
      doc.switchToPage(i);
      // Sem margem de baixo, o rodapé não abre página nova.
      doc.page.margins.bottom = 0;
      doc.font("Helvetica").fontSize(8).fillColor(MUTED)
        .text(`Móveis de Valor · EAD · ${data.company.name}`, M, H - M + 8, { width: 300, lineBreak: false })
        .text(`Página ${i + 1} de ${range.count}`, W - M - 100, H - M + 8, { width: 100, align: "right", lineBreak: false });
    }
    doc.end();
  });
}
