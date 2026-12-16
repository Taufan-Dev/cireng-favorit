"use client";

import * as React from "react";
import { Download, Receipt, Wallet } from "lucide-react";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
} from "@/components/ui";
import { StatCard } from "@/components/dashboard/StatCard";
import { formatRupiah, formatTanggalSingkat } from "@/lib/utils/format";
import type { PayrollEmployeeDetailView } from "./actions";
import type { DailyCalculationRow } from "@/lib/payroll/calculator";
import type { PayrollStatus } from "@/types";

interface MyPayslipsClientProps {
  runningEstimate: {
    periodStart: string;
    periodEnd: string;
    eligibleDays: number;
    totalBaseSalary: number;
    totalIncentive: number;
    totalDeductions: number;
    netSalary: number;
    dailyRows: DailyCalculationRow[];
  } | null;
  publishedPayslips: {
    payrollId: string;
    periodStart: string;
    periodEnd: string;
    status: PayrollStatus;
    publishedAt: string | null;
    detail: PayrollEmployeeDetailView;
  }[];
}

export function MyPayslipsClient({
  runningEstimate,
  publishedPayslips,
}: MyPayslipsClientProps) {
  return (
    <div className="space-y-6">
      {/* Akumulasi Gaji Berjalan Bulan Ini */}
      {runningEstimate && (
        <Card className="border-blue-200 bg-primary-soft/30">
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2">
                <Wallet className="h-5 w-5 text-primary" />
                Akumulasi Gaji Berjalan Bulan Ini
              </CardTitle>
              <CardDescription>
                Periode {formatTanggalSingkat(runningEstimate.periodStart)} s.d.{" "}
                {formatTanggalSingkat(runningEstimate.periodEnd)} (estimasi
                real-time sebelum payroll diterbitkan)
              </CardDescription>
            </div>
            <Badge variant="primary">Berjalan</Badge>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatCard
                title="Hari Masuk Kerja"
                value={`${runningEstimate.eligibleDays} Hari`}
                icon={<Wallet className="h-4 w-4" />}
                tone="primary"
              />
              <StatCard
                title="Gaji Dasar Terkumpul"
                value={formatRupiah(runningEstimate.totalBaseSalary)}
                icon={<Wallet className="h-4 w-4" />}
                tone="neutral"
              />
              <StatCard
                title="Insentif & Bonus"
                value={formatRupiah(runningEstimate.totalIncentive)}
                icon={<Wallet className="h-4 w-4" />}
                tone="success"
              />
              <StatCard
                title="Estimasi Bersih Saat Ini"
                value={formatRupiah(runningEstimate.netSalary)}
                subtitle={`Potongan sementara: -${formatRupiah(
                  runningEstimate.totalDeductions
                )}`}
                icon={<Wallet className="h-4 w-4" />}
                tone="warning"
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Daftar Slip Gaji Resmi (Published) */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Slip Gaji Resmi (Published)</CardTitle>
            <CardDescription>
              Hanya menampilkan slip gaji yang sudah diterbitkan resmi oleh
              pengelola beserta rincian potongan Anda.
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {publishedPayslips.length === 0 ? (
            <EmptyState
              title="Belum Ada Slip Gaji Diterbitkan"
              description="Slip gaji resmi akan muncul di sini setelah periode penggajian dipublikasikan (Published)."
              icon={<Receipt className="h-6 w-6" />}
            />
          ) : (
            publishedPayslips.map((slip) => (
              <Card key={slip.payrollId} className="border-border">
                <CardHeader>
                  <div>
                    <CardTitle className="text-sm sm:text-base">
                      Periode {formatTanggalSingkat(slip.periodStart)} –{" "}
                      {formatTanggalSingkat(slip.periodEnd)}
                    </CardTitle>
                    <CardDescription>
                      Masuk: {slip.detail.eligibleDays} hari • Terlambat:{" "}
                      {slip.detail.totalLateMinutes} menit
                    </CardDescription>
                  </div>
                  <div className="text-right space-y-1.5">
                    <Badge variant="success">Published</Badge>
                    <p className="text-base font-bold text-primary-dark">
                      {formatRupiah(slip.detail.netSalary)}
                    </p>
                    <a
                      href={`/api/reports/payslip/${slip.payrollId}`}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-xs font-medium text-text-primary hover:bg-surface-muted"
                    >
                      <Download className="h-3.5 w-3.5 text-primary" />
                      Unduh Slip PDF
                    </a>
                  </div>
                </CardHeader>

                <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
                  <div className="space-y-1.5">
                    <p className="font-semibold text-success uppercase">
                      Penghasilan
                    </p>
                    {slip.detail.items
                      .filter((i) => i.itemType === "earning")
                      .map((i) => (
                        <div
                          key={i.id}
                          className="flex justify-between gap-2 border-b border-border/50 pb-1"
                        >
                          <span>{i.title}</span>
                          <strong className="text-success">
                            +{formatRupiah(i.amount)}
                          </strong>
                        </div>
                      ))}
                  </div>
                  <div className="space-y-1.5">
                    <p className="font-semibold text-danger uppercase">
                      Rincian Potongan
                    </p>
                    {slip.detail.items.filter((i) => i.itemType === "deduction")
                      .length === 0 ? (
                      <p className="text-text-secondary">Tidak ada potongan.</p>
                    ) : (
                      slip.detail.items
                        .filter((i) => i.itemType === "deduction")
                        .map((i) => (
                          <div
                            key={i.id}
                            className="flex justify-between gap-2 border-b border-border/50 pb-1"
                          >
                            <div>
                              <span className="font-medium text-text-primary">
                                {i.title}
                              </span>
                              <p className="text-[11px] text-text-secondary">
                                {i.description}
                              </p>
                            </div>
                            <strong className="text-danger whitespace-nowrap">
                              -{formatRupiah(i.amount)}
                            </strong>
                          </div>
                        ))
                    )}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
