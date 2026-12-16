import Link from "next/link";
import {
  Banknote,
  Clock,
  FileWarning,
  HeartPulse,
  ShieldCheck,
  UserCheck,
  UserMinus,
  Users,
} from "lucide-react";
import { requireRole } from "@/lib/auth/guards";
import { getSuperAdminDashboardStats } from "@/services/dashboard";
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

export default async function SuperAdminDashboardPage() {
  await requireRole(["super_admin"]);
  const stats = await getSuperAdminDashboardStats();

  const totalPresentToday = stats.todayCounts.present + stats.todayCounts.late;

  return (
    <>
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Karyawan Aktif"
          value={stats.activeEmployees}
          subtitle={`Total terdaftar: ${stats.totalEmployees} karyawan`}
          icon={<Users className="h-5 w-5" />}
          tone="primary"
        />
        <StatCard
          title="Hadir Hari Ini"
          value={totalPresentToday}
          subtitle={`Tepat waktu: ${stats.todayCounts.present} • Terlambat: ${stats.todayCounts.late}`}
          icon={<UserCheck className="h-5 w-5" />}
          tone="success"
        />
        <StatCard
          title="Terlambat Hari Ini"
          value={stats.todayCounts.late}
          subtitle={`Izin: ${stats.todayCounts.permission} | Sakit: ${stats.todayCounts.sick} | Alpa: ${stats.todayCounts.absent}`}
          icon={<Clock className="h-5 w-5" />}
          tone="warning"
        />
        <StatCard
          title="Total Penggajian Terbaru"
          value={formatRupiah(stats.currentPayrollTotal)}
          subtitle={
            stats.currentPayrollPeriod
              ? `${stats.currentPayrollPeriod} (${stats.currentPayrollStatus})`
              : "Belum ada periode payroll"
          }
          icon={<Banknote className="h-5 w-5" />}
          tone="neutral"
        />
      </section>

      {/* Ringkasan Status Harian */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center justify-between py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-info-soft text-info">
                <FileWarning className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs text-text-secondary">Izin Hari Ini</p>
                <p className="text-lg font-bold text-text-primary">
                  {stats.todayCounts.permission}
                </p>
              </div>
            </div>
            <Badge variant="info">Permission</Badge>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface-muted text-text-secondary">
                <HeartPulse className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs text-text-secondary">Sakit Hari Ini</p>
                <p className="text-lg font-bold text-text-primary">
                  {stats.todayCounts.sick}
                </p>
              </div>
            </div>
            <Badge variant="default">Sick</Badge>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-danger-soft text-danger">
                <UserMinus className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs text-text-secondary">
                  Tidak Hadir Hari Ini
                </p>
                <p className="text-lg font-bold text-text-primary">
                  {stats.todayCounts.absent}
                </p>
              </div>
            </div>
            <Badge variant="danger">Absent</Badge>
          </CardContent>
        </Card>
      </section>

      {/* Grafik Kehadiran & Keterlambatan */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <AttendanceTrendChart data={stats.trend} />
        <LatenessTrendChart data={stats.trend} />
      </section>

      {/* Aktivitas Terbaru (Audit Log) */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Aktivitas Terbaru Sistem</CardTitle>
            <CardDescription>
              Log perubahan akun, karyawan, gaji, absensi, dan payroll
            </CardDescription>
          </div>
          <Link
            href="/super-admin/employees"
            className="text-xs font-medium text-primary hover:underline"
          >
            Kelola Karyawan →
          </Link>
        </CardHeader>
        <CardContent>
          {stats.recentActivities.length === 0 ? (
            <EmptyState
              title="Belum Ada Aktivitas"
              description="Aktivitas administratif yang dilakukan oleh Super Admin dan Admin akan tercatat otomatis di sini."
              icon={<ShieldCheck className="h-6 w-6" />}
              className="py-8"
            />
          ) : (
            <div className="divide-y divide-border">
              {stats.recentActivities.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="outline">{item.action}</Badge>
                      <span className="text-xs font-semibold text-text-primary">
                        {item.actorName}
                      </span>
                    </div>
                    <p className="text-xs text-text-secondary">
                      {item.description}
                    </p>
                  </div>
                  <span className="text-[11px] text-text-secondary whitespace-nowrap">
                    {formatTanggalSingkat(item.createdAt)} •{" "}
                    {formatWaktu(item.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
