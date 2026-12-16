"use client";

import * as React from "react";
import { Banknote, Clock, Download, FileText } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DatePicker,
  Select,
} from "@/components/ui";
import { formatTanggalSingkat } from "@/lib/utils/format";

interface ReportsCenterClientProps {
  payrolls: {
    id: string;
    periodStart: string;
    periodEnd: string;
    status: string;
  }[];
  employees: {
    id: string;
    employeeCode: string;
    fullName: string;
  }[];
}

export function ReportsCenterClient({
  payrolls,
  employees,
}: ReportsCenterClientProps) {
  const [period, setPeriod] = React.useState<"daily" | "weekly" | "monthly">(
    "monthly"
  );
  const [refDate, setRefDate] = React.useState("");
  const [employeeId, setEmployeeId] = React.useState("all");
  const [selectedPayrollId, setSelectedPayrollId] = React.useState(
    payrolls[0]?.id ?? ""
  );
  const [payslipEmployeeId, setPayslipEmployeeId] = React.useState(
    employees[0]?.id ?? ""
  );

  const dateParam = refDate ? `&date=${refDate}` : "";
  const attendanceUrl = `/api/reports/attendance?period=${period}${dateParam}&employeeId=${employeeId}`;
  const lateUrl = `/api/reports/late?period=${period}${dateParam}&employeeId=${employeeId}`;
  const payrollUrl = selectedPayrollId
    ? `/api/reports/payroll/${selectedPayrollId}`
    : "#";
  const payslipUrl =
    selectedPayrollId && payslipEmployeeId
      ? `/api/reports/payslip/${selectedPayrollId}?employeeId=${payslipEmployeeId}`
      : "#";

  return (
    <div className="space-y-5">
      {/* Filter Rekap Absensi & Keterlambatan */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Laporan Absensi & Keterlambatan (PDF)</CardTitle>
            <CardDescription>
              Pilih periode dan karyawan lalu unduh laporan resmi berformat PDF.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Select
              label="Jenis Periode"
              value={period}
              onChange={(e) =>
                setPeriod(e.target.value as "daily" | "weekly" | "monthly")
              }
              options={[
                { label: "Harian", value: "daily" },
                { label: "Mingguan", value: "weekly" },
                { label: "Bulanan", value: "monthly" },
              ]}
            />
            <DatePicker
              label="Tanggal Referensi"
              value={refDate}
              onChange={(e) => setRefDate(e.target.value)}
            />
            <Select
              label="Filter Karyawan"
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              options={[
                { label: "Semua Karyawan", value: "all" },
                ...employees.map((e) => ({
                  label: `${e.employeeCode} — ${e.fullName}`,
                  value: e.id,
                })),
              ]}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <a
              href={attendanceUrl}
              className="flex items-center justify-between rounded-xl border border-border bg-background/70 p-4 transition-colors hover:bg-surface-muted"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-text-primary">
                    Laporan Rekap Absensi PDF
                  </p>
                  <p className="text-xs text-text-secondary">
                    Seluruh status kehadiran & jam check-in/out
                  </p>
                </div>
              </div>
              <Download className="h-4 w-4 text-primary" />
            </a>

            <a
              href={lateUrl}
              className="flex items-center justify-between rounded-xl border border-border bg-background/70 p-4 transition-colors hover:bg-surface-muted"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-warning-soft text-warning">
                  <Clock className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-text-primary">
                    Laporan Keterlambatan PDF
                  </p>
                  <p className="text-xs text-text-secondary">
                    Daftar karyawan terlambat & akumulasi menit
                  </p>
                </div>
              </div>
              <Download className="h-4 w-4 text-warning" />
            </a>
          </div>
        </CardContent>
      </Card>

      {/* Laporan Penggajian & Slip Gaji */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Laporan Penggajian & Slip Gaji (PDF)</CardTitle>
            <CardDescription>
              Unduh rekapitulasi payroll periode atau slip gaji individual
              karyawan.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Pilih Periode Payroll"
              value={selectedPayrollId}
              onChange={(e) => setSelectedPayrollId(e.target.value)}
              options={
                payrolls.length === 0
                  ? [{ label: "Belum ada periode payroll", value: "" }]
                  : payrolls.map((p) => ({
                      label: `${formatTanggalSingkat(
                        p.periodStart
                      )} – ${formatTanggalSingkat(p.periodEnd)} (${p.status})`,
                      value: p.id,
                    }))
              }
            />
            <Select
              label="Pilih Karyawan (Untuk Slip Gaji Individual)"
              value={payslipEmployeeId}
              onChange={(e) => setPayslipEmployeeId(e.target.value)}
              options={
                employees.length === 0
                  ? [{ label: "Belum ada karyawan", value: "" }]
                  : employees.map((e) => ({
                      label: `${e.employeeCode} — ${e.fullName}`,
                      value: e.id,
                    }))
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <a
              href={payrollUrl}
              aria-disabled={!selectedPayrollId}
              className={
                selectedPayrollId
                  ? "flex items-center justify-between rounded-xl border border-border bg-background/70 p-4 transition-colors hover:bg-surface-muted"
                  : "pointer-events-none opacity-50 flex items-center justify-between rounded-xl border border-border bg-background/70 p-4"
              }
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-success-soft text-success">
                  <Banknote className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-text-primary">
                    Laporan Rekap Payroll PDF
                  </p>
                  <p className="text-xs text-text-secondary">
                    Ringkasan gaji seluruh karyawan pada periode terpilih
                  </p>
                </div>
              </div>
              <Download className="h-4 w-4 text-success" />
            </a>

            <a
              href={payslipUrl}
              aria-disabled={!selectedPayrollId || !payslipEmployeeId}
              className={
                selectedPayrollId && payslipEmployeeId
                  ? "flex items-center justify-between rounded-xl border border-border bg-background/70 p-4 transition-colors hover:bg-surface-muted"
                  : "pointer-events-none opacity-50 flex items-center justify-between rounded-xl border border-border bg-background/70 p-4"
              }
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-text-primary">
                    Slip Gaji Karyawan PDF
                  </p>
                  <p className="text-xs text-text-secondary">
                    Slip individual lengkap dengan rincian harian & potongan
                  </p>
                </div>
              </div>
              <Download className="h-4 w-4 text-primary" />
            </a>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
