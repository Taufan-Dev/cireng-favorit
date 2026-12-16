import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  buildAttendanceReportPdfBuffer,
  buildLateReportPdfBuffer,
  buildPayrollReportPdfBuffer,
  buildPayslipPdfBuffer,
} from "../src/lib/pdf/generator.ts";

describe("PDF Generation (Slip Gaji, Absensi, Keterlambatan, Payroll)", () => {
  it("menghasilkan buffer PDF valid (%PDF-) untuk Slip Gaji lengkap dengan rincian harian & potongan", async () => {
    const buf = await buildPayslipPdfBuffer({
      employeeCode: "CF-001",
      employeeName: "Dedi",
      position: "Operator",
      periodStart: "2026-09-12",
      periodEnd: "2026-10-11",
      status: "published",
      publishedAt: "2026-10-12T10:00:00+07:00",
      eligibleDays: 2,
      totalLateMinutes: 10,
      totalBaseSalary: 140000,
      totalIncentive: 80013,
      totalDeductions: 155000,
      netSalary: 65013,
      items: [
        {
          itemType: "earning",
          title: "Total Gaji Harian",
          description: "Akumulasi 2 hari hadir",
          amount: 140000,
        },
        {
          itemType: "deduction",
          title: "Kasbon",
          description: "Pengembalian kasbon bulan berjalan",
          amount: 150000,
        },
      ],
      dailyRows: [
        {
          workDate: "2026-09-12",
          status: "present",
          notes: null,
          dailyWage: 60000,
          incentive: 5000,
          bonus: 10000,
          dayTotal: 75000,
        },
        {
          workDate: "2026-09-14",
          status: "sick",
          notes: "Demam",
          dailyWage: 0,
          incentive: 0,
          bonus: 0,
          dayTotal: 0,
        },
      ],
    });

    assert.ok(Buffer.isBuffer(buf));
    assert.ok(buf.length > 1000);
    assert.equal(buf.subarray(0, 5).toString("ascii"), "%PDF-");
  });

  it("menghasilkan buffer PDF valid untuk Rekap Absensi, Keterlambatan, dan Payroll", async () => {
    const attBuf = await buildAttendanceReportPdfBuffer({
      title: "LAPORAN REKAPITULASI ABSENSI",
      startDate: "2026-12-01",
      endDate: "2026-12-16",
      summary: {
        total: 1,
        present: 1,
        late: 0,
        permission: 0,
        sick: 0,
        absent: 0,
        totalLateMinutes: 0,
      },
      rows: [
        {
          workDate: "2026-12-16",
          sessionName: "Sesi Pagi",
          employeeCode: "CF-001",
          employeeName: "Budi Santoso",
          status: "present",
          checkInAt: "2026-12-16T07:55:00+07:00",
          checkOutAt: "2026-12-16T17:00:00+07:00",
          lateMinutes: 0,
        },
      ],
    });
    assert.equal(attBuf.subarray(0, 5).toString("ascii"), "%PDF-");

    const lateBuf = await buildLateReportPdfBuffer({
      startDate: "2026-12-01",
      endDate: "2026-12-16",
      rows: [
        {
          workDate: "2026-12-15",
          employeeCode: "CF-002",
          employeeName: "Siti Aminah",
          sessionName: "Sesi Pagi",
          checkInAt: "2026-12-15T08:30:00+07:00",
          lateMinutes: 15,
          notes: "Macet",
        },
      ],
    });
    assert.equal(lateBuf.subarray(0, 5).toString("ascii"), "%PDF-");

    const payBuf = await buildPayrollReportPdfBuffer({
      periodStart: "2026-12-01",
      periodEnd: "2026-12-31",
      status: "published",
      totalEmployees: 1,
      totalBaseSalary: 1500000,
      totalIncentive: 360000,
      totalDeductions: 100000,
      grandTotal: 1760000,
      details: [
        {
          employeeCode: "CF-001",
          employeeName: "Budi Santoso",
          position: "Kepala Produksi",
          eligibleDays: 24,
          totalLateMinutes: 0,
          totalBaseSalary: 1500000,
          totalIncentive: 360000,
          totalDeductions: 100000,
          netSalary: 1760000,
        },
      ],
    });
    assert.equal(payBuf.subarray(0, 5).toString("ascii"), "%PDF-");
  });
});
