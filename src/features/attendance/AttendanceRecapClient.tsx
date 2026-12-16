"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  CalendarCheck2,
  Clock,
  Download,
  Edit2,
  FileWarning,
  UserCheck,
  UserMinus,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DatePicker,
  EmptyState,
  Input,
  Modal,
  Pagination,
  Select,
  Table,
  Textarea,
  useToast,
  type TableColumn,
} from "@/components/ui";
import { StatCard } from "@/components/dashboard/StatCard";
import { formatTanggalSingkat, formatWaktu } from "@/lib/utils/format";
import type { RecapPeriod } from "@/lib/attendance/late-calculator";
import type { AttendanceStatus } from "@/types";
import {
  correctAttendanceAction,
  type AttendanceRecapRow,
  type AttendanceRecapSummary,
} from "./actions";

interface AttendanceRecapClientProps {
  personalOnly?: boolean;
  period: RecapPeriod;
  referenceDate: string;
  startDate: string;
  endDate: string;
  rows: AttendanceRecapRow[];
  summary: AttendanceRecapSummary;
  employees: { id: string; employeeCode: string; fullName: string }[];
  selectedEmployeeId: string;
  selectedStatus: string;
}

const STATUS_BADGE: Record<
  AttendanceStatus,
  {
    label: string;
    variant: "success" | "warning" | "info" | "default" | "danger";
  }
> = {
  present: { label: "Hadir", variant: "success" },
  late: { label: "Terlambat", variant: "warning" },
  permission: { label: "Izin", variant: "info" },
  sick: { label: "Sakit", variant: "default" },
  absent: { label: "Tidak Hadir", variant: "danger" },
};

const PAGE_SIZE = 10;

export function AttendanceRecapClient({
  personalOnly = false,
  period,
  referenceDate,
  startDate,
  endDate,
  rows,
  summary,
  employees,
  selectedEmployeeId,
  selectedStatus,
}: AttendanceRecapClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  const [page, setPage] = React.useState(1);

  // Quick correction modal (admin / super_admin only)
  const [editTarget, setEditTarget] = React.useState<AttendanceRecapRow | null>(
    null
  );
  const [newStatus, setNewStatus] = React.useState<AttendanceStatus>("present");
  const [newCheckIn, setNewCheckIn] = React.useState("");
  const [newCheckOut, setNewCheckOut] = React.useState("");
  const [lateMinutes, setLateMinutes] = React.useState("0");
  const [reason, setReason] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  const pushFilter = (next: {
    period?: RecapPeriod;
    date?: string;
    employeeId?: string;
    status?: string;
  }) => {
    const params = new URLSearchParams(searchParams.toString());
    const p = next.period ?? period;
    const d = next.date ?? referenceDate;
    const e = next.employeeId ?? selectedEmployeeId;
    const s = next.status ?? selectedStatus;

    params.set("period", p);
    params.set("date", d);
    if (!personalOnly && e && e !== "all") params.set("employeeId", e);
    else params.delete("employeeId");
    if (s && s !== "all") params.set("status", s);
    else params.delete("status");

    setPage(1);
    router.push(`${pathname}?${params.toString()}`);
  };

  const openCorrection = (row: AttendanceRecapRow) => {
    setEditTarget(row);
    setNewStatus(row.status);
    setNewCheckIn(row.checkInHHMM);
    setNewCheckOut(row.checkOutHHMM);
    setLateMinutes(String(row.lateMinutes));
    setReason("");
  };

  const handleSaveCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;

    setSubmitting(true);
    const res = await correctAttendanceAction({
      recordId: editTarget.id,
      employeeId: editTarget.employeeId,
      sessionId: editTarget.sessionId,
      newStatus,
      newCheckInTime: newCheckIn,
      newCheckOutTime: newCheckOut,
      lateMinutes: Number(lateMinutes) || 0,
      reason,
    });
    setSubmitting(false);

    if (!res.success) {
      showToast({
        type: "error",
        title: "Koreksi Gagal",
        description: res.message,
      });
      return;
    }

    showToast({
      type: "success",
      title: "Koreksi Disimpan",
      description: res.message,
    });
    setEditTarget(null);
    router.refresh();
  };

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const paginatedRows = React.useMemo(() => {
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * PAGE_SIZE;
    return rows.slice(start, start + PAGE_SIZE);
  }, [rows, page, totalPages]);

  const columns: TableColumn<AttendanceRecapRow>[] = [
    {
      key: "date",
      header: "Tanggal & Sesi",
      render: (row) => (
        <div>
          <p className="text-xs font-semibold text-text-primary">
            {formatTanggalSingkat(row.workDate)}
          </p>
          <p className="text-[11px] text-text-secondary">{row.sessionName}</p>
        </div>
      ),
    },
    ...(!personalOnly
      ? [
          {
            key: "emp",
            header: "Karyawan",
            render: (row: AttendanceRecapRow) => (
              <div>
                <p className="font-medium text-text-primary">
                  {row.employeeName}
                </p>
                <p className="text-xs text-text-secondary">
                  {row.employeeCode} • {row.position}
                </p>
              </div>
            ),
          },
        ]
      : []),
    {
      key: "checkin",
      header: "Check-in",
      render: (row) => (
        <span className="text-xs">{formatWaktu(row.checkInAt)}</span>
      ),
    },
    {
      key: "checkout",
      header: "Check-out",
      render: (row) => (
        <span className="text-xs">{formatWaktu(row.checkOutAt)}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => {
        const badge = STATUS_BADGE[row.status];
        return (
          <Badge variant={badge.variant} dot>
            {badge.label}
            {row.lateMinutes > 0 ? ` (${row.lateMinutes}m)` : ""}
          </Badge>
        );
      },
    },
    ...(!personalOnly
      ? [
          {
            key: "actions",
            header: "Aksi",
            headerClassName: "text-right",
            className: "text-right",
            render: (row: AttendanceRecapRow) => (
              <Button
                variant="outline"
                size="sm"
                onClick={() => openCorrection(row)}
                leftIcon={<Edit2 className="h-3.5 w-3.5" />}
              >
                Koreksi
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-5">
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          title="Hadir Tepat Waktu"
          value={summary.present}
          subtitle={`Total record: ${summary.total}`}
          icon={<UserCheck className="h-5 w-5" />}
          tone="success"
        />
        <StatCard
          title="Terlambat"
          value={summary.late}
          subtitle={`Total ${summary.totalLateMinutes} menit`}
          icon={<Clock className="h-5 w-5" />}
          tone="warning"
        />
        <StatCard
          title="Izin / Sakit"
          value={summary.permission + summary.sick}
          subtitle={`Izin: ${summary.permission} • Sakit: ${summary.sick}`}
          icon={<FileWarning className="h-5 w-5" />}
          tone="primary"
        />
        <StatCard
          title="Tidak Hadir (Alpa)"
          value={summary.absent}
          subtitle={`${formatTanggalSingkat(startDate)} – ${formatTanggalSingkat(
            endDate
          )}`}
          icon={<UserMinus className="h-5 w-5" />}
          tone="danger"
        />
      </section>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>
              {personalOnly ? "Riwayat Absensi Pribadi" : "Rekapitulasi Absensi"}
            </CardTitle>
            <CardDescription>
              Rentang aktif: {formatTanggalSingkat(startDate)} s.d.{" "}
              {formatTanggalSingkat(endDate)}
            </CardDescription>
          </div>

          <div className="flex flex-wrap gap-1.5 pt-2 sm:pt-0">
            <a
              href={`/api/reports/attendance?period=${period}&date=${referenceDate}&employeeId=${selectedEmployeeId}&status=${selectedStatus}${
                personalOnly ? "&personal=1" : ""
              }`}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-xs font-medium text-text-primary hover:bg-surface-muted"
            >
              <Download className="h-3.5 w-3.5 text-primary" />
              PDF
            </a>
            {(["daily", "weekly", "monthly"] as const).map((p) => (
              <Button
                key={p}
                size="sm"
                variant={period === p ? "primary" : "outline"}
                onClick={() => pushFilter({ period: p })}
              >
                {p === "daily"
                  ? "Harian"
                  : p === "weekly"
                  ? "Mingguan"
                  : "Bulanan"}
              </Button>
            ))}
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <DatePicker
              label="Tanggal Referensi"
              value={referenceDate}
              onChange={(e) => pushFilter({ date: e.target.value })}
            />
            {!personalOnly && (
              <Select
                label="Karyawan"
                value={selectedEmployeeId}
                onChange={(e) => pushFilter({ employeeId: e.target.value })}
                options={[
                  { label: "Semua Karyawan", value: "all" },
                  ...employees.map((emp) => ({
                    label: `${emp.employeeCode} — ${emp.fullName}`,
                    value: emp.id,
                  })),
                ]}
              />
            )}
            <Select
              label="Filter Status"
              value={selectedStatus}
              onChange={(e) => pushFilter({ status: e.target.value })}
              options={[
                { label: "Semua Status", value: "all" },
                { label: "Hadir", value: "present" },
                { label: "Terlambat", value: "late" },
                { label: "Izin", value: "permission" },
                { label: "Sakit", value: "sick" },
                { label: "Tidak Hadir", value: "absent" },
              ]}
            />
          </div>

          <Table
            columns={columns}
            data={paginatedRows}
            rowKey={(row) => row.id}
            emptyState={
              <EmptyState
                title="Belum Ada Catatan Absensi"
                description="Tidak ada data kehadiran pada rentang tanggal dan filter yang dipilih."
                icon={<CalendarCheck2 className="h-6 w-6" />}
              />
            }
            mobileCardRender={(row) => {
              const badge = STATUS_BADGE[row.status];
              return (
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-text-primary">
                        {personalOnly ? row.sessionName : row.employeeName}
                      </p>
                      <p className="text-xs text-text-secondary">
                        {formatTanggalSingkat(row.workDate)}
                        {!personalOnly ? ` • ${row.employeeCode}` : ""}
                      </p>
                    </div>
                    <Badge variant={badge.variant} dot>
                      {badge.label}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-2 rounded-lg bg-background p-2.5 text-xs">
                    <div>
                      <span className="text-text-secondary block">Check-in</span>
                      <strong>{formatWaktu(row.checkInAt)}</strong>
                    </div>
                    <div>
                      <span className="text-text-secondary block">
                        Check-out
                      </span>
                      <strong>{formatWaktu(row.checkOutAt)}</strong>
                    </div>
                  </div>
                  {!personalOnly && (
                    <div className="flex justify-end">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openCorrection(row)}
                      >
                        Koreksi
                      </Button>
                    </div>
                  )}
                </div>
              );
            }}
          />

          <Pagination
            currentPage={Math.min(page, totalPages)}
            totalPages={totalPages}
            totalItems={rows.length}
            onPageChange={setPage}
          />
        </CardContent>
      </Card>

      {/* Modal Koreksi Cepat */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => !submitting && setEditTarget(null)}
        title="Koreksi Absensi Karyawan"
        description={
          editTarget
            ? `${editTarget.employeeCode} — ${editTarget.employeeName} (${editTarget.sessionName})`
            : undefined
        }
      >
        <form onSubmit={handleSaveCorrection} className="space-y-4">
          <Select
            label="Status Kehadiran Baru"
            value={newStatus}
            onChange={(e) => setNewStatus(e.target.value as AttendanceStatus)}
            options={[
              { label: "Hadir (Present)", value: "present" },
              { label: "Terlambat (Late)", value: "late" },
              { label: "Izin (Permission)", value: "permission" },
              { label: "Sakit (Sick)", value: "sick" },
              { label: "Tidak Hadir (Absent)", value: "absent" },
            ]}
            required
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input
              label="Jam Check-in (WIB)"
              type="time"
              value={newCheckIn}
              onChange={(e) => setNewCheckIn(e.target.value)}
            />
            <Input
              label="Jam Check-out (WIB)"
              type="time"
              value={newCheckOut}
              onChange={(e) => setNewCheckOut(e.target.value)}
            />
            <Input
              label="Menit Terlambat"
              type="number"
              min="0"
              value={lateMinutes}
              onChange={(e) => setLateMinutes(e.target.value)}
              required
            />
          </div>
          <Textarea
            label="Alasan Koreksi Wajib"
            placeholder="Jelaskan alasan koreksi (minimal 5 karakter)..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setEditTarget(null)}
              disabled={submitting}
            >
              Batal
            </Button>
            <Button type="submit" isLoading={submitting}>
              Simpan Koreksi
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
