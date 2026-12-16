import Link from "next/link";
import { CalendarCheck2, Clock, Receipt, ScanLine, Wallet } from "lucide-react";
import { requireRole } from "@/lib/auth/guards";
import { getEmployeeDashboardStats } from "@/services/dashboard";
import { StatCard } from "@/components/dashboard/StatCard";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
} from "@/components/ui";
import { formatRupiah, formatTanggalSingkat, formatWaktu } from "@/lib/utils/format";
import type { AttendanceStatus } from "@/types";

const STATUS_LABEL: Record<
  AttendanceStatus,
  { label: string; variant: "success" | "warning" | "info" | "default" | "danger" }
> = {
  present: { label: "Hadir", variant: "success" },
  late: { label: "Terlambat", variant: "warning" },
  permission: { label: "Izin", variant: "info" },
  sick: { label: "Sakit", variant: "default" },
  absent: { label: "Tidak Hadir", variant: "danger" },
};

export default async function EmployeeDashboardPage() {
  const user = await requireRole(["employee"]);
  const stats = await getEmployeeDashboardStats(user.employee?.id ?? null);

  const todayBadge = stats.todayRecord.status
    ? STATUS_LABEL[stats.todayRecord.status]
    : { label: "Belum Absen", variant: "default" as const };

  return (
    <>
      <Card className="border-blue-200 bg-gradient-to-r from-primary-soft/80 to-surface">
        <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={todayBadge.variant} dot>
                {todayBadge.label}
              </Badge>
              {user.employee ? (
                <span className="text-xs text-text-secondary">
                  Kode: {user.employee.employeeCode} • {user.employee.position}
                </span>
              ) : (
                <span className="text-xs text-warning font-medium">
                  Akun Anda belum terhubung ke data karyawan — hubungi Super Admin
                </span>
              )}
            </div>
            <h2 className="text-lg font-bold text-text-primary">
              Halo, {user.fullName}
            </h2>
            <p className="text-xs text-text-secondary">
              Check-in:{" "}
              <strong className="text-text-primary">
                {formatWaktu(stats.todayRecord.checkInAt)}
              </strong>{" "}
              • Check-out:{" "}
              <strong className="text-text-primary">
                {formatWaktu(stats.todayRecord.checkOutAt)}
              </strong>
              {stats.todayRecord.lateMinutes > 0
                ? ` • Terlambat ${stats.todayRecord.lateMinutes} menit`
                : ""}
            </p>
          </div>

          <Link
            href="/employee/scanner"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-primary-dark"
          >
            <ScanLine className="h-4 w-4" />
            Scan QR Absensi
          </Link>
        </CardContent>
      </Card>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Kehadiran Bulan Ini"
          value={`${stats.monthlyAttendanceCount} Hari`}
          subtitle="Hadir + terlambat periode berjalan"
          icon={<CalendarCheck2 className="h-5 w-5" />}
          tone="success"
        />
        <StatCard
          title="Keterlambatan Bulan Ini"
          value={`${stats.monthlyLateCount} Kali`}
          subtitle={`Total ${stats.monthlyLateMinutes} menit`}
          icon={<Clock className="h-5 w-5" />}
          tone="warning"
        />
        <StatCard
          title="Estimasi Insentif Bulan Ini"
          value={formatRupiah(stats.estimatedIncentive)}
          subtitle="Berdasarkan pengaturan gaji aktif"
          icon={<Wallet className="h-5 w-5" />}
          tone="primary"
        />
        <StatCard
          title="Slip Gaji Terbaru"
          value={
            stats.latestPublishedPayslip
              ? formatRupiah(stats.latestPublishedPayslip.netSalary)
              : "Belum Terbit"
          }
          subtitle={
            stats.latestPublishedPayslip
              ? `${stats.latestPublishedPayslip.periodStart} s.d. ${stats.latestPublishedPayslip.periodEnd}`
              : "Hanya tampil setelah Published"
          }
          icon={<Receipt className="h-5 w-5" />}
          tone="neutral"
        />
      </section>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Riwayat Kehadiran Pribadi Terbaru</CardTitle>
            <CardDescription>
              7 catatan absensi terakhir milik Anda (terlindungi RLS)
            </CardDescription>
          </div>
          <Link
            href="/employee/profile"
            className="text-xs font-medium text-primary hover:underline"
          >
            Profil Saya →
          </Link>
        </CardHeader>
        <CardContent>
          {stats.recentRecords.length === 0 ? (
            <EmptyState
              title="Belum Ada Riwayat Absensi"
              description="Catatan check-in dan check-out Anda akan tampil di sini setelah melakukan scan QR."
              icon={<CalendarCheck2 className="h-6 w-6" />}
              className="py-8"
            />
          ) : (
            <div className="divide-y divide-border">
              {stats.recentRecords.map((rec) => {
                const badge = STATUS_LABEL[rec.status];
                return (
                  <div
                    key={rec.id}
                    className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-sm font-medium text-text-primary">
                        {rec.sessionName} • {formatTanggalSingkat(rec.workDate)}
                      </p>
                      <p className="text-xs text-text-secondary">
                        In: {formatWaktu(rec.checkInAt)} • Out:{" "}
                        {formatWaktu(rec.checkOutAt)}
                      </p>
                    </div>
                    <Badge variant={badge.variant} dot>
                      {badge.label}
                      {rec.lateMinutes > 0 ? ` (${rec.lateMinutes}m)` : ""}
                    </Badge>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
