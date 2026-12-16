"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  History,
  Send,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  Modal,
  Textarea,
  useToast,
} from "@/components/ui";
import { StatCard } from "@/components/dashboard/StatCard";
import { formatRupiah, formatTanggalSingkat } from "@/lib/utils/format";
import type { UserRole } from "@/types";
import {
  publishPayrollAction,
  reviewPayrollAction,
  revisePayrollAction,
  type PayrollDetailPageData,
  type PayrollEmployeeDetailView,
} from "./actions";

interface PayrollDetailClientProps {
  backHref: string;
  userRole: UserRole;
  data: PayrollDetailPageData;
}

const DAY_STATUS_BADGE = {
  present: { label: "Hadir", variant: "success" as const },
  late: { label: "Terlambat", variant: "warning" as const },
  permission: { label: "Izin (Tidak Digaji)", variant: "info" as const },
  sick: { label: "Sakit (Tidak Digaji)", variant: "default" as const },
  absent: { label: "Alpa (Tidak Digaji)", variant: "danger" as const },
  off: { label: "Libur / Off", variant: "outline" as const },
};

export function PayrollDetailClient({
  backHref,
  userRole,
  data,
}: PayrollDetailClientProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const { payroll, details, revisions } = data;

  const [expandedId, setExpandedId] = React.useState<string | null>(
    details[0]?.id ?? null
  );
  const [publishConfirm, setPublishConfirm] = React.useState(false);
  const [reviseOpen, setReviseOpen] = React.useState(false);
  const [reviseReason, setReviseReason] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  const handleReview = async () => {
    setSubmitting(true);
    const res = await reviewPayrollAction(payroll.id);
    setSubmitting(false);
    if (!res.success) {
      showToast({ type: "error", title: "Gagal", description: res.message });
      return;
    }
    showToast({ type: "success", title: "Reviewed", description: res.message });
    router.refresh();
  };

  const handlePublish = async () => {
    setSubmitting(true);
    const res = await publishPayrollAction(payroll.id);
    setSubmitting(false);
    if (!res.success) {
      showToast({ type: "error", title: "Gagal Publish", description: res.message });
      return;
    }
    showToast({ type: "success", title: "Published", description: res.message });
    setPublishConfirm(false);
    router.refresh();
  };

  const handleRevise = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const res = await revisePayrollAction({
      payrollId: payroll.id,
      reason: reviseReason,
    });
    setSubmitting(false);
    if (!res.success) {
      showToast({ type: "error", title: "Gagal Revisi", description: res.message });
      return;
    }
    showToast({ type: "success", title: "Direvisi", description: res.message });
    setReviseOpen(false);
    setReviseReason("");
    router.refresh();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={backHref}
          className="inline-flex items-center gap-2 text-sm font-medium text-text-secondary hover:text-text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Daftar Payroll
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/api/reports/payroll/${payroll.id}`}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-xs font-medium text-text-primary hover:bg-surface-muted"
          >
            <Download className="h-3.5 w-3.5 text-primary" />
            Unduh Laporan PDF
          </a>
          {payroll.status === "draft" && (
            <Button
              variant="outline"
              size="sm"
              isLoading={submitting}
              onClick={handleReview}
              leftIcon={<CheckCircle2 className="h-4 w-4" />}
            >
              Tandai Reviewed
            </Button>
          )}
          {(payroll.status === "draft" || payroll.status === "reviewed") && (
            <Button
              variant="success"
              size="sm"
              onClick={() => setPublishConfirm(true)}
              leftIcon={<Send className="h-4 w-4" />}
            >
              Terbitkan (Publish)
            </Button>
          )}
          {userRole === "super_admin" &&
            (payroll.status === "published" || payroll.status === "revised") && (
              <Button
                variant="danger"
                size="sm"
                onClick={() => setReviseOpen(true)}
                leftIcon={<History className="h-4 w-4" />}
              >
                Revisi Payroll
              </Button>
            )}
        </div>
      </div>

      {/* Ringkasan Periode */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Gaji Dasar"
          value={formatRupiah(payroll.totalBaseSalary)}
          subtitle={`${payroll.totalEmployees} karyawan`}
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="primary"
        />
        <StatCard
          title="Total Insentif & Tambahan"
          value={formatRupiah(payroll.totalIncentive)}
          subtitle="Insentif harian + bonus + tambahan"
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="success"
        />
        <StatCard
          title="Total Potongan"
          value={formatRupiah(payroll.totalDeductions)}
          subtitle="Kasbon, keterlambatan, dll."
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="danger"
        />
        <StatCard
          title="Grand Total Bersih"
          value={formatRupiah(payroll.grandTotal)}
          subtitle={`Status: ${payroll.status.toUpperCase()}`}
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="neutral"
        />
      </section>

      {/* Rincian Per Karyawan (Expandable seperti tabel Excel harian) */}
      <div className="space-y-3">
        {details.map((emp: PayrollEmployeeDetailView) => {
          const isOpen = expandedId === emp.id;
          return (
            <Card key={emp.id}>
              <CardHeader
                className="cursor-pointer hover:bg-background/60 transition-colors"
                onClick={() => setExpandedId(isOpen ? null : emp.id)}
              >
                <div className="space-y-0.5">
                  <CardTitle className="text-sm sm:text-base">
                    {emp.employeeCode} — {emp.employeeName}
                  </CardTitle>
                  <CardDescription>
                    {emp.position} • Masuk: {emp.eligibleDays} hari • Terlambat:{" "}
                    {emp.totalLateMinutes} menit
                  </CardDescription>
                </div>

                <div className="flex items-center gap-3 pt-2 sm:pt-0">
                  <div className="text-right text-xs">
                    <p className="text-text-secondary">
                      Gaji {formatRupiah(emp.totalBaseSalary)} + Insentif{" "}
                      {formatRupiah(emp.totalIncentive)} - Potongan{" "}
                      {formatRupiah(emp.totalDeductions)}
                    </p>
                      <p className="text-sm font-bold text-primary-dark">
                        Bersih: {formatRupiah(emp.netSalary)}
                      </p>
                      <a
                        href={`/api/reports/payslip/${payroll.id}?employeeId=${emp.employeeId}`}
                        onClick={(e) => e.stopPropagation()}
                        className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                      >
                        <Download className="h-3 w-3" />
                        Slip PDF
                      </a>
                    </div>
                  {isOpen ? (
                    <ChevronUp className="h-4 w-4 text-text-secondary" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-text-secondary" />
                  )}
                </div>
              </CardHeader>

              {isOpen && (
                <CardContent className="space-y-4 border-t border-border">
                  {/* Tabel Rincian Harian (Gaya Excel Pengguna) */}
                  {emp.dailyRows.length > 0 && (
                    <div className="overflow-x-auto rounded-lg border border-border">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-border bg-background">
                            <th className="px-3 py-2 font-semibold">No</th>
                            <th className="px-3 py-2 font-semibold">Tanggal</th>
                            <th className="px-3 py-2 font-semibold">Status</th>
                            <th className="px-3 py-2 font-semibold text-right">
                              Gaji
                            </th>
                            <th className="px-3 py-2 font-semibold text-right">
                              Insentif
                            </th>
                            <th className="px-3 py-2 font-semibold text-right">
                              Bonus
                            </th>
                            <th className="px-3 py-2 font-semibold text-right">
                              Total Harian
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {emp.dailyRows.map((d, idx) => {
                            const st = DAY_STATUS_BADGE[d.status];
                            return (
                              <tr
                                key={d.workDate}
                                className={
                                  d.status === "absent" ||
                                  d.status === "sick" ||
                                  d.status === "permission"
                                    ? "bg-danger-soft/20"
                                    : ""
                                }
                              >
                                <td className="px-3 py-2 text-text-secondary">
                                  {idx + 1}
                                </td>
                                <td className="px-3 py-2 font-medium whitespace-nowrap">
                                  {formatTanggalSingkat(d.workDate)}
                                </td>
                                <td className="px-3 py-2">
                                  <Badge variant={st.variant}>{st.label}</Badge>
                                  {d.notes && (
                                    <span className="ml-1.5 text-[11px] text-text-secondary">
                                      ({d.notes})
                                    </span>
                                  )}
                                </td>
                                <td className="px-3 py-2 text-right">
                                  {formatRupiah(d.dailyWage)}
                                </td>
                                <td className="px-3 py-2 text-right text-success">
                                  {formatRupiah(d.incentive)}
                                </td>
                                <td className="px-3 py-2 text-right text-primary-dark">
                                  {formatRupiah(d.bonus)}
                                </td>
                                <td className="px-3 py-2 text-right font-semibold">
                                  {formatRupiah(d.dayTotal)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Rincian Komponen Penghasilan & Potongan */}
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="rounded-lg border border-border p-3.5 space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wider text-success">
                        Komponen Penghasilan
                      </p>
                      {emp.items
                        .filter((it) => it.itemType === "earning")
                        .map((it) => (
                          <div
                            key={it.id}
                            className="flex items-start justify-between gap-2 text-xs border-b border-border/60 pb-1.5 last:border-0"
                          >
                            <div>
                              <p className="font-medium text-text-primary">
                                {it.title}
                              </p>
                              <p className="text-[11px] text-text-secondary">
                                {it.description}
                              </p>
                            </div>
                            <span className="font-semibold text-success whitespace-nowrap">
                              +{formatRupiah(it.amount)}
                            </span>
                          </div>
                        ))}
                    </div>

                    <div className="rounded-lg border border-border p-3.5 space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wider text-danger">
                        Rincian Potongan
                      </p>
                      {emp.items.filter((it) => it.itemType === "deduction")
                        .length === 0 ? (
                        <p className="text-xs text-text-secondary">
                          Tidak ada potongan pada periode ini.
                        </p>
                      ) : (
                        emp.items
                          .filter((it) => it.itemType === "deduction")
                          .map((it) => (
                            <div
                              key={it.id}
                              className="flex items-start justify-between gap-2 text-xs border-b border-border/60 pb-1.5 last:border-0"
                            >
                              <div>
                                <p className="font-medium text-text-primary">
                                  {it.title}
                                </p>
                                <p className="text-[11px] text-text-secondary">
                                  {it.description}
                                </p>
                              </div>
                              <span className="font-semibold text-danger whitespace-nowrap">
                                -{formatRupiah(it.amount)}
                              </span>
                            </div>
                          ))
                      )}
                    </div>
                  </div>
                </CardContent>
              )}
            </Card>
          );
        })}
      </div>

      {/* Histori Revisi bila ada */}
      {revisions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Histori Revisi Resmi</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border text-xs">
            {revisions.map((rev) => (
              <div key={rev.id} className="py-2.5 flex justify-between gap-3">
                <div>
                  <p className="font-semibold">
                    Revisi #{rev.revisionNumber} — oleh {rev.revisedByName}
                  </p>
                  <p className="text-text-secondary">{rev.reason}</p>
                </div>
                <span className="text-text-secondary whitespace-nowrap">
                  {formatTanggalSingkat(rev.createdAt)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <ConfirmDialog
        open={publishConfirm}
        onClose={() => !submitting && setPublishConfirm(false)}
        onConfirm={handlePublish}
        isLoading={submitting}
        variant="primary"
        title="Terbitkan (Publish) Payroll?"
        description="Setelah diterbitkan, seluruh potongan & insentif terkait akan terkunci (applied) dan slip gaji langsung dapat dilihat oleh masing-masing karyawan."
        confirmLabel="Ya, Terbitkan"
      />

      <Modal
        open={reviseOpen}
        onClose={() => !submitting && setReviseOpen(false)}
        title="Revisi Payroll Diterbitkan"
        description="Mencatat snapshot revisi resmi sebelum membuat perhitungan ulang."
      >
        <form onSubmit={handleRevise} className="space-y-4">
          <Textarea
            label="Alasan Revisi Wajib"
            placeholder="Jelaskan alasan revisi payroll ini..."
            value={reviseReason}
            onChange={(e) => setReviseReason(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setReviseOpen(false)}
              disabled={submitting}
            >
              Batal
            </Button>
            <Button type="submit" variant="danger" isLoading={submitting}>
              Simpan Revisi
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
