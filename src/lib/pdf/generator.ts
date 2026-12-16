import PDFDocument from "pdfkit";

/**
 * Layanan pembuat dokumen PDF profesional (server-only) menggunakan PDFKit.
 * Menghasilkan Buffer PDF untuk Slip Gaji, Rekap Absensi, Laporan Keterlambatan,
 * dan Laporan Penggajian.
 */

const idrFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

function fmtRp(amount: number): string {
  return idrFormatter.format(Number.isFinite(amount) ? amount : 0);
}

function fmtDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "-";
  const d = new Date(dateStr.length === 10 ? `${dateStr}T00:00:00+07:00` : dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(d);
}

function fmtTime(iso: string | null | undefined): string {
  if (!iso) return "--:--";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "--:--";
  return `${new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  }).format(d)} WIB`;
}

function renderPdfToBuffer(
  draw: (doc: PDFKit.PDFDocument) => void
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: 40,
      bufferPages: true,
      info: {
        Title: "Dokumen Resmi — Cireng Favorit Attendance System",
        Author: "Cireng Favorit",
      },
    });

    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    draw(doc);
    doc.end();
  });
}

function drawDocumentHeader(
  doc: PDFKit.PDFDocument,
  title: string,
  subtitle: string
) {
  const pageWidth = doc.page.width - 80;
  doc
    .save()
    .rect(40, 36, pageWidth, 56)
    .fill("#1D4ED8")
    .restore();

  doc
    .fillColor("#FFFFFF")
    .font("Helvetica-Bold")
    .fontSize(15)
    .text("CIRENG FAVORIT — SISTEM ABSENSI & PENGGAJIAN", 54, 48, {
      width: pageWidth - 28,
    });

  doc
    .font("Helvetica")
    .fontSize(9.5)
    .text(`${title}  |  ${subtitle}`, 54, 69, {
      width: pageWidth - 28,
    });

  doc.fillColor("#0F172A");
  doc.y = 108;
}

function drawFooterPageNumbers(doc: PDFKit.PDFDocument) {
  const range = doc.bufferedPageRange();
  const printedAt = new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date());

  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    const y = doc.page.height - 32;
    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor("#64748B")
      .text(
        `Dicetak pada ${printedAt} WIB • Dokumen Resmi Cireng Favorit`,
        40,
        y,
        { align: "left", width: 340 }
      )
      .text(`Halaman ${i + 1} dari ${range.count}`, 40, y, {
        align: "right",
        width: doc.page.width - 80,
      });
  }
}

function ensureSpace(doc: PDFKit.PDFDocument, neededHeight: number) {
  if (doc.y + neededHeight > doc.page.height - 55) {
    doc.addPage();
    doc.y = 44;
  }
}

function drawTableRow(
  doc: PDFKit.PDFDocument,
  cols: { text: string; width: number; align?: "left" | "right" }[],
  options?: { isHeader?: boolean; zebra?: boolean }
) {
  const rowHeight = 20;
  ensureSpace(doc, rowHeight + 4);
  const startY = doc.y;
  const totalWidth = cols.reduce((acc, c) => acc + c.width, 0);

  if (options?.isHeader) {
    doc.save().rect(40, startY, totalWidth, rowHeight).fill("#E2E8F0").restore();
  } else if (options?.zebra) {
    doc.save().rect(40, startY, totalWidth, rowHeight).fill("#F8FAFC").restore();
  }

  let x = 40;
  doc
    .font(options?.isHeader ? "Helvetica-Bold" : "Helvetica")
    .fontSize(options?.isHeader ? 8.5 : 8)
    .fillColor("#0F172A");

  for (const col of cols) {
    doc.text(col.text, x + 5, startY + 6, {
      width: col.width - 10,
      align: col.align ?? "left",
      ellipsis: true,
      lineBreak: false,
    });
    x += col.width;
  }

  doc
    .save()
    .moveTo(40, startY + rowHeight)
    .lineTo(40 + totalWidth, startY + rowHeight)
    .lineWidth(0.5)
    .strokeColor("#E2E8F0")
    .stroke()
    .restore();

  doc.y = startY + rowHeight;
}

export interface PayslipPdfInput {
  employeeCode: string;
  employeeName: string;
  position: string;
  periodStart: string;
  periodEnd: string;
  status: string;
  publishedAt: string | null;
  eligibleDays: number;
  totalLateMinutes: number;
  totalBaseSalary: number;
  totalIncentive: number;
  totalDeductions: number;
  netSalary: number;
  items: {
    itemType: "earning" | "deduction";
    title: string;
    description: string;
    amount: number;
  }[];
  dailyRows: {
    workDate: string;
    status: string;
    notes: string | null;
    dailyWage: number;
    incentive: number;
    bonus: number;
    dayTotal: number;
  }[];
}

export async function buildPayslipPdfBuffer(
  input: PayslipPdfInput
): Promise<Buffer> {
  return renderPdfToBuffer((doc) => {
    drawDocumentHeader(
      doc,
      "SLIP GAJI KARYAWAN",
      `Periode ${fmtDate(input.periodStart)} – ${fmtDate(input.periodEnd)}`
    );

    // Identitas karyawan
    doc.font("Helvetica-Bold").fontSize(10).text("Informasi Karyawan");
    doc.moveDown(0.3);
    doc.font("Helvetica").fontSize(9);
    doc.text(`Nama / Kode   : ${input.employeeName} (${input.employeeCode})`);
    doc.text(`Jabatan       : ${input.position}`);
    doc.text(
      `Status Slip   : ${input.status.toUpperCase()} ${
        input.publishedAt ? `(Terbit: ${fmtDate(input.publishedAt)})` : ""
      }`
    );
    doc.text(
      `Kehadiran     : ${input.eligibleDays} hari masuk • Keterlambatan: ${input.totalLateMinutes} menit`
    );

    doc.moveDown(0.8);

    // Kotak Ringkasan
    const boxY = doc.y;
    const boxW = doc.page.width - 80;
    doc
      .save()
      .roundedRect(40, boxY, boxW, 56, 6)
      .fillAndStroke("#EFF6FF", "#BFDBFE")
      .restore();

    doc.font("Helvetica").fontSize(8.5).fillColor("#64748B");
    doc.text("Total Gaji Dasar", 54, boxY + 10);
    doc.text("Total Insentif & Tambahan", 190, boxY + 10);
    doc.text("Total Potongan", 340, boxY + 10);
    doc.text("GAJI BERSIH", 455, boxY + 10);

    doc.font("Helvetica-Bold").fontSize(11).fillColor("#0F172A");
    doc.text(fmtRp(input.totalBaseSalary), 54, boxY + 26);
    doc.fillColor("#16A34A").text(fmtRp(input.totalIncentive), 190, boxY + 26);
    doc.fillColor("#EF4444").text(`-${fmtRp(input.totalDeductions)}`, 340, boxY + 26);
    doc.fillColor("#1D4ED8").text(fmtRp(input.netSalary), 455, boxY + 26);

    doc.fillColor("#0F172A");
    doc.y = boxY + 70;

    // Rincian Penghasilan & Potongan
    doc.font("Helvetica-Bold").fontSize(10).text("Rincian Penghasilan & Potongan");
    doc.moveDown(0.3);
    drawTableRow(
      doc,
      [
        { text: "Jenis", width: 70 },
        { text: "Komponen", width: 140 },
        { text: "Keterangan", width: 215 },
        { text: "Nominal", width: 90, align: "right" },
      ],
      { isHeader: true }
    );

    input.items.forEach((item, idx) => {
      drawTableRow(
        doc,
        [
          {
            text: item.itemType === "earning" ? "Penghasilan" : "Potongan",
            width: 70,
          },
          { text: item.title, width: 140 },
          { text: item.description, width: 215 },
          {
            text:
              item.itemType === "earning"
                ? fmtRp(item.amount)
                : `-${fmtRp(item.amount)}`,
            width: 90,
            align: "right",
          },
        ],
        { zebra: idx % 2 === 1 }
      );
    });

    if (input.dailyRows.length > 0) {
      doc.moveDown(1);
      ensureSpace(doc, 60);
      doc.font("Helvetica-Bold").fontSize(10).text("Rincian Kehadiran Harian");
      doc.moveDown(0.3);

      drawTableRow(
        doc,
        [
          { text: "No", width: 28 },
          { text: "Tanggal", width: 82 },
          { text: "Status / Keterangan", width: 145 },
          { text: "Gaji", width: 65, align: "right" },
          { text: "Insentif", width: 65, align: "right" },
          { text: "Bonus", width: 60, align: "right" },
          { text: "Total", width: 70, align: "right" },
        ],
        { isHeader: true }
      );

      input.dailyRows.forEach((d, idx) => {
        const statusText = d.notes ? `${d.status} (${d.notes})` : d.status;
        drawTableRow(
          doc,
          [
            { text: String(idx + 1), width: 28 },
            { text: fmtDate(d.workDate), width: 82 },
            { text: statusText, width: 145 },
            { text: fmtRp(d.dailyWage), width: 65, align: "right" },
            { text: fmtRp(d.incentive), width: 65, align: "right" },
            { text: fmtRp(d.bonus), width: 60, align: "right" },
            { text: fmtRp(d.dayTotal), width: 70, align: "right" },
          ],
          { zebra: idx % 2 === 1 }
        );
      });
    }

    drawFooterPageNumbers(doc);
  });
}

export interface AttendanceReportPdfInput {
  title: string;
  startDate: string;
  endDate: string;
  summary: {
    total: number;
    present: number;
    late: number;
    permission: number;
    sick: number;
    absent: number;
    totalLateMinutes: number;
  };
  rows: {
    workDate: string;
    sessionName: string;
    employeeCode: string;
    employeeName: string;
    status: string;
    checkInAt: string | null;
    checkOutAt: string | null;
    lateMinutes: number;
  }[];
}

export async function buildAttendanceReportPdfBuffer(
  input: AttendanceReportPdfInput
): Promise<Buffer> {
  return renderPdfToBuffer((doc) => {
    drawDocumentHeader(
      doc,
      input.title,
      `Periode ${fmtDate(input.startDate)} – ${fmtDate(input.endDate)}`
    );

    doc.font("Helvetica").fontSize(9);
    doc.text(
      `Ringkasan: Total ${input.summary.total} | Hadir: ${input.summary.present} | Terlambat: ${input.summary.late} (${input.summary.totalLateMinutes} menit) | Izin: ${input.summary.permission} | Sakit: ${input.summary.sick} | Alpa: ${input.summary.absent}`
    );
    doc.moveDown(0.7);

    drawTableRow(
      doc,
      [
        { text: "Tanggal", width: 72 },
        { text: "Karyawan", width: 135 },
        { text: "Sesi", width: 100 },
        { text: "In", width: 58 },
        { text: "Out", width: 58 },
        { text: "Status", width: 55 },
        { text: "Telat", width: 37, align: "right" },
      ],
      { isHeader: true }
    );

    input.rows.forEach((r, idx) => {
      drawTableRow(
        doc,
        [
          { text: fmtDate(r.workDate), width: 72 },
          { text: `${r.employeeCode} ${r.employeeName}`, width: 135 },
          { text: r.sessionName, width: 100 },
          { text: fmtTime(r.checkInAt), width: 58 },
          { text: fmtTime(r.checkOutAt), width: 58 },
          { text: r.status, width: 55 },
          { text: `${r.lateMinutes}m`, width: 37, align: "right" },
        ],
        { zebra: idx % 2 === 1 }
      );
    });

    drawFooterPageNumbers(doc);
  });
}

export interface LateReportPdfInput {
  startDate: string;
  endDate: string;
  rows: {
    workDate: string;
    employeeCode: string;
    employeeName: string;
    sessionName: string;
    checkInAt: string | null;
    lateMinutes: number;
    notes: string | null;
  }[];
}

export async function buildLateReportPdfBuffer(
  input: LateReportPdfInput
): Promise<Buffer> {
  return renderPdfToBuffer((doc) => {
    drawDocumentHeader(
      doc,
      "LAPORAN KETERLAMBATAN KARYAWAN",
      `Periode ${fmtDate(input.startDate)} – ${fmtDate(input.endDate)}`
    );

    const totalMinutes = input.rows.reduce((a, r) => a + r.lateMinutes, 0);
    doc.font("Helvetica").fontSize(9);
    doc.text(
      `Total Kejadian Terlambat: ${input.rows.length} kali  |  Akumulasi Keterlambatan: ${totalMinutes} menit`
    );
    doc.moveDown(0.7);

    drawTableRow(
      doc,
      [
        { text: "Tanggal", width: 75 },
        { text: "Karyawan", width: 135 },
        { text: "Sesi", width: 105 },
        { text: "Check-in", width: 65 },
        { text: "Telat", width: 45, align: "right" },
        { text: "Keterangan", width: 90 },
      ],
      { isHeader: true }
    );

    input.rows.forEach((r, idx) => {
      drawTableRow(
        doc,
        [
          { text: fmtDate(r.workDate), width: 75 },
          { text: `${r.employeeCode} ${r.employeeName}`, width: 135 },
          { text: r.sessionName, width: 105 },
          { text: fmtTime(r.checkInAt), width: 65 },
          { text: `${r.lateMinutes}m`, width: 45, align: "right" },
          { text: r.notes || "-", width: 90 },
        ],
        { zebra: idx % 2 === 1 }
      );
    });

    drawFooterPageNumbers(doc);
  });
}

export interface PayrollReportPdfInput {
  periodStart: string;
  periodEnd: string;
  status: string;
  totalEmployees: number;
  totalBaseSalary: number;
  totalIncentive: number;
  totalDeductions: number;
  grandTotal: number;
  details: {
    employeeCode: string;
    employeeName: string;
    position: string;
    eligibleDays: number;
    totalLateMinutes: number;
    totalBaseSalary: number;
    totalIncentive: number;
    totalDeductions: number;
    netSalary: number;
  }[];
}

export async function buildPayrollReportPdfBuffer(
  input: PayrollReportPdfInput
): Promise<Buffer> {
  return renderPdfToBuffer((doc) => {
    drawDocumentHeader(
      doc,
      "LAPORAN REKAPITULASI PENGGAJIAN",
      `Periode ${fmtDate(input.periodStart)} – ${fmtDate(input.periodEnd)} (${input.status.toUpperCase()})`
    );

    doc.font("Helvetica").fontSize(9);
    doc.text(
      `Jumlah Karyawan: ${input.totalEmployees} | Total Gaji Dasar: ${fmtRp(
        input.totalBaseSalary
      )} | Total Insentif: ${fmtRp(input.totalIncentive)} | Total Potongan: -${fmtRp(
        input.totalDeductions
      )}`
    );
    doc
      .font("Helvetica-Bold")
      .fontSize(10)
      .text(`Grand Total Dibayarkan: ${fmtRp(input.grandTotal)}`);
    doc.moveDown(0.7);

    drawTableRow(
      doc,
      [
        { text: "Karyawan", width: 130 },
        { text: "Masuk", width: 45, align: "right" },
        { text: "Telat", width: 40, align: "right" },
        { text: "Gaji Dasar", width: 75, align: "right" },
        { text: "Insentif", width: 75, align: "right" },
        { text: "Potongan", width: 70, align: "right" },
        { text: "Bersih", width: 80, align: "right" },
      ],
      { isHeader: true }
    );

    input.details.forEach((d, idx) => {
      drawTableRow(
        doc,
        [
          { text: `${d.employeeCode} ${d.employeeName}`, width: 130 },
          { text: `${d.eligibleDays}h`, width: 45, align: "right" },
          { text: `${d.totalLateMinutes}m`, width: 40, align: "right" },
          { text: fmtRp(d.totalBaseSalary), width: 75, align: "right" },
          { text: fmtRp(d.totalIncentive), width: 75, align: "right" },
          { text: `-${fmtRp(d.totalDeductions)}`, width: 70, align: "right" },
          { text: fmtRp(d.netSalary), width: 80, align: "right" },
        ],
        { zebra: idx % 2 === 1 }
      );
    });

    drawFooterPageNumbers(doc);
  });
}
