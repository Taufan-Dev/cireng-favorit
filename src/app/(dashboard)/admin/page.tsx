import Link from "next/link";
import { Banknote, CalendarClock, Clock, Users } from "lucide-react";
import { requireRole } from "@/lib/auth/guards";
import { getAdminDashboardStats } from "@/services/dashboard";
import { StatCard } from "@/components/dashboard/StatCard";
import {
  AttendanceTrendChart,
  LatenessTrendChart,
} from "@/components/dashboard/AttendanceCharts";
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

export default async function AdminDashboardPage() {
  await requireRole(["admin"]);
  const stats = await getAdminDashboardStats();

  const totalPresentToday = stats.todayCounts.present + stats.todayCounts.late;

  return (
    <>
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Karyawan"
          value={stats.activeEmployees}
          subtitle={`Total terdaftar: ${stats.totalEmployees} karyawan`}
          icon={<Users className="h-5 w-5" />}
          tone="primary"
        />
        <StatCard
          title="Sesi Absensi Aktif"
          value={`${stats.openSessions.length} Sesi`}
          subtitle={`Hadir hari ini: ${totalPresentToday} karyawan`}
          icon={<CalendarClock className="h-5 w-5" />}
          tone="success"
        />
        <StatCard
          title="Terlambat Hari Ini"
          value={stats.todayCounts.late}
          subtitle={`Izin: ${stats.todayCounts.permission} • Sakit: ${stats.todayCounts.sick}`}
          icon={<Clock className="h-5 w-5" />}
          tone="warning"
        />
        <StatCard
          title="Ringkasan Payroll"
          value={
            stats.latestPayroll
              ? formatRupiah(stats.latestPayroll.grandTotal)
              : "Belum Ada"
          }
          subtitle={
            stats.latestPayroll
              ? `${stats.latestPayroll.periodStart} s.d. ${stats.latestPayroll.periodEnd} (${stats.latestPayroll.status})`
              : "Belum ada periode payroll"
          }
          icon={<Banknote className="h-5 w-5" />}
          tone="neutral"
        />
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <AttendanceTrendChart data={stats.trend} />
        <LatenessTrendChart data={stats.trend} />
      </section>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Aktivitas Sesi Absensi Terbaru</CardTitle>
            <CardDescription>
              Pemantauan sesi absensi terjadwal, aktif, maupun selesai
            </CardDescription>
          </div>
          <Link
            href="/admin/employees"
            className="text-xs font-medium text-primary hover:underline"
          >
            Lihat Karyawan →
          </Link>
        </CardHeader>
        <CardContent>
          {stats.recentSessions.length === 0 ? (
            <EmptyState
              title="Belum Ada Sesi Absensi"
              description="Sesi absensi harian yang dibuat akan muncul di sini."
              icon={<CalendarClock className="h-6 w-6" />}
              className="py-8"
            />
          ) : (
            <div className="divide-y divide-border">
              {stats.recentSessions.map((ses) => (
                <div
                  key={ses.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div>
                    <p className="text-sm font-medium text-text-primary">
                      {ses.sessionName}
                    </p>
                    <p className="text-xs text-text-secondary">
                      Tanggal kerja: {formatTanggalSingkat(ses.workDate)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        ses.status === "open"
                          ? "success"
                          : ses.status === "scheduled"
                          ? "info"
                          : ses.status === "cancelled"
                          ? "danger"
                          : "default"
                      }
                    >
                      {ses.status}
                    </Badge>
                    <span className="hidden sm:inline text-xs text-text-secondary">
                      {formatWaktu(ses.updatedAt)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
