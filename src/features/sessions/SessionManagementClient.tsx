"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  CheckCircle2,
  Clock,
  Edit2,
  Lock,
  Play,
  Plus,
  Search,
  Trash2,
  XCircle,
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
import { formatTanggalSingkat } from "@/lib/utils/format";
import type { AttendanceSessionStatus } from "@/types";
import {
  createAttendanceSessionAction,
  deleteEmployeeScheduleAction,
  transitionAttendanceSessionStatusAction,
  updateAttendanceSessionAction,
  upsertEmployeeScheduleAction,
  type EmployeeScheduleRow,
  type SessionEmployeeOption,
  type SessionListRow,
} from "./actions";

interface SessionManagementClientProps {
  sessions: SessionListRow[];
  schedules: EmployeeScheduleRow[];
  employees: SessionEmployeeOption[];
}

const STATUS_BADGE: Record<
  AttendanceSessionStatus,
  { label: string; variant: "info" | "success" | "default" | "danger" }
> = {
  scheduled: { label: "Scheduled (Terjadwal)", variant: "info" },
  open: { label: "Open (QR Aktif)", variant: "success" },
  closed: { label: "Closed (Ditutup)", variant: "default" },
  cancelled: { label: "Cancelled (Dibatalkan)", variant: "danger" },
};

const DAY_LABELS: Record<number, string> = {
  0: "Minggu",
  1: "Senin",
  2: "Selasa",
  3: "Rabu",
  4: "Kamis",
  5: "Jumat",
  6: "Sabtu",
};

const PAGE_SIZE = 10;

export function SessionManagementClient({
  sessions,
  schedules,
  employees,
}: SessionManagementClientProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = React.useState<"sessions" | "schedules">(
    "sessions"
  );
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [dateFilter, setDateFilter] = React.useState("");
  const [page, setPage] = React.useState(1);

  // Create / Edit Session modal
  const [formOpen, setFormOpen] = React.useState(false);
  const [editingSession, setEditingSession] =
    React.useState<SessionListRow | null>(null);
  const [sessionName, setSessionName] = React.useState("");
  const [workDate, setWorkDate] = React.useState("");
  const [startTime, setStartTime] = React.useState("08:00");
  const [endTime, setEndTime] = React.useState("17:00");
  const [checkInDeadline, setCheckInDeadline] = React.useState("08:15");

  // Transition dialogs
  const [confirmTransition, setConfirmTransition] = React.useState<{
    session: SessionListRow;
    targetStatus: "open" | "closed";
  } | null>(null);
  const [cancelTarget, setCancelTarget] = React.useState<SessionListRow | null>(
    null
  );
  const [cancelReason, setCancelReason] = React.useState("");

  // Employee schedule modal
  const [scheduleOpen, setScheduleOpen] = React.useState(false);
  const [schedEmployeeId, setSchedEmployeeId] = React.useState(
    employees[0]?.id ?? ""
  );
  const [schedDay, setSchedDay] = React.useState("1");
  const [schedStart, setSchedStart] = React.useState("08:00");
  const [schedEnd, setSchedEnd] = React.useState("17:00");
  const [schedGrace, setSchedGrace] = React.useState("15");

  const [submitting, setSubmitting] = React.useState(false);

  const openCount = sessions.filter((s) => s.status === "open").length;
  const scheduledCount = sessions.filter((s) => s.status === "scheduled").length;
  const closedCount = sessions.filter((s) => s.status === "closed").length;

  const filteredSessions = React.useMemo(() => {
    const q = search.toLowerCase();
    return sessions.filter((s) => {
      const matchStatus = statusFilter === "all" || s.status === statusFilter;
      const matchDate = !dateFilter || s.workDate === dateFilter;
      const matchText =
        !q ||
        s.sessionName.toLowerCase().includes(q) ||
        s.createdByName.toLowerCase().includes(q);
      return matchStatus && matchDate && matchText;
    });
  }, [sessions, search, statusFilter, dateFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredSessions.length / PAGE_SIZE));
  const paginatedSessions = React.useMemo(() => {
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredSessions.slice(start, start + PAGE_SIZE);
  }, [filteredSessions, page, totalPages]);

  const openCreateModal = () => {
    setEditingSession(null);
    const todayStr = new Date().toISOString().slice(0, 10);
    setSessionName("Sesi Operasional Harian");
    setWorkDate(todayStr);
    setStartTime("08:00");
    setEndTime("17:00");
    setCheckInDeadline("08:15");
    setFormOpen(true);
  };

  const openEditModal = (row: SessionListRow) => {
    setEditingSession(row);
    setSessionName(row.sessionName);
    setWorkDate(row.workDate);
    setStartTime(row.startTimeHHMM);
    setEndTime(row.endTimeHHMM);
    setCheckInDeadline(row.checkInDeadlineHHMM);
    setFormOpen(true);
  };

  const handleSaveSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    const payload = {
      sessionName,
      workDate,
      startTime,
      endTime,
      checkInDeadline,
    };

    const res = editingSession
      ? await updateAttendanceSessionAction({ ...payload, id: editingSession.id })
      : await createAttendanceSessionAction(payload);

    setSubmitting(false);

    if (!res.success) {
      showToast({
        type: "error",
        title: editingSession ? "Gagal Mengubah Sesi" : "Gagal Membuat Sesi",
        description: res.message,
      });
      return;
    }

    showToast({ type: "success", title: "Berhasil", description: res.message });
    setFormOpen(false);
    router.refresh();
  };

  const handleConfirmOpenClose = async () => {
    if (!confirmTransition) return;
    setSubmitting(true);

    const res = await transitionAttendanceSessionStatusAction({
      id: confirmTransition.session.id,
      targetStatus: confirmTransition.targetStatus,
    });

    setSubmitting(false);

    if (!res.success) {
      showToast({ type: "error", title: "Gagal", description: res.message });
      return;
    }

    showToast({ type: "success", title: "Status Diperbarui", description: res.message });
    setConfirmTransition(null);
    router.refresh();
  };

  const handleCancelSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget) return;

    setSubmitting(true);
    const res = await transitionAttendanceSessionStatusAction({
      id: cancelTarget.id,
      targetStatus: "cancelled",
      reason: cancelReason,
    });
    setSubmitting(false);

    if (!res.success) {
      showToast({
        type: "error",
        title: "Gagal Membatalkan Sesi",
        description: res.message,
      });
      return;
    }

    showToast({ type: "success", title: "Dibatalkan", description: res.message });
    setCancelTarget(null);
    setCancelReason("");
    router.refresh();
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    const res = await upsertEmployeeScheduleAction({
      employeeId: schedEmployeeId,
      dayOfWeek: Number(schedDay),
      shiftStart: schedStart,
      shiftEnd: schedEnd,
      graceMinutes: Number(schedGrace),
      isActive: true,
    });

    setSubmitting(false);
    if (!res.success) {
      showToast({ type: "error", title: "Gagal", description: res.message });
      return;
    }

    showToast({ type: "success", title: "Berhasil", description: res.message });
    setScheduleOpen(false);
    router.refresh();
  };

  const handleDeleteSchedule = async (id: string) => {
    setSubmitting(true);
    const res = await deleteEmployeeScheduleAction(id);
    setSubmitting(false);

    if (!res.success) {
      showToast({ type: "error", title: "Gagal", description: res.message });
      return;
    }
    showToast({ type: "success", title: "Dihapus", description: res.message });
    router.refresh();
  };

  const sessionColumns: TableColumn<SessionListRow>[] = [
    {
      key: "date",
      header: "Tanggal Kerja",
      render: (row) => (
        <span className="text-xs font-medium text-text-primary whitespace-nowrap">
          {formatTanggalSingkat(row.workDate)}
        </span>
      ),
    },
    {
      key: "name",
      header: "Nama Sesi & Jadwal",
      render: (row) => (
        <div className="space-y-0.5">
          <p className="font-semibold text-text-primary">{row.sessionName}</p>
          <p className="text-xs text-text-secondary">
            Jam: {row.startTimeHHMM} – {row.endTimeHHMM} WIB • Batas Telat:{" "}
            <strong className="text-text-primary">
              {row.checkInDeadlineHHMM} WIB
            </strong>
          </p>
        </div>
      ),
    },
    {
      key: "count",
      header: "Absensi",
      render: (row) => (
        <span className="text-xs font-medium text-text-secondary">
          {row.attendanceCount} record
        </span>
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
          </Badge>
        );
      },
    },
    {
      key: "actions",
      header: "Aksi",
      headerClassName: "text-right",
      className: "text-right",
      render: (row) => (
        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
          {(row.status === "scheduled" || row.status === "open") && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => openEditModal(row)}
              leftIcon={<Edit2 className="h-3.5 w-3.5" />}
            >
              Edit
            </Button>
          )}
          {row.status === "scheduled" && (
            <Button
              variant="success"
              size="sm"
              onClick={() =>
                setConfirmTransition({ session: row, targetStatus: "open" })
              }
              leftIcon={<Play className="h-3.5 w-3.5" />}
            >
              Buka Sesi
            </Button>
          )}
          {row.status === "open" && (
            <Button
              variant="primary"
              size="sm"
              onClick={() =>
                setConfirmTransition({ session: row, targetStatus: "closed" })
              }
              leftIcon={<Lock className="h-3.5 w-3.5" />}
            >
              Tutup Sesi
            </Button>
          )}
          {(row.status === "scheduled" || row.status === "open") && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setCancelTarget(row);
                setCancelReason("");
              }}
              leftIcon={<XCircle className="h-3.5 w-3.5 text-danger" />}
            >
              Batalkan
            </Button>
          )}
          {(row.status === "closed" || row.status === "cancelled") && (
            <span className="text-xs text-text-secondary">Selesai</span>
          )}
        </div>
      ),
    },
  ];

  const scheduleColumns: TableColumn<EmployeeScheduleRow>[] = [
    {
      key: "emp",
      header: "Karyawan",
      render: (row) => (
        <div>
          <p className="font-semibold text-text-primary">{row.employeeName}</p>
          <p className="text-xs text-text-secondary">{row.employeeCode}</p>
        </div>
      ),
    },
    {
      key: "day",
      header: "Hari",
      render: (row) => (
        <Badge variant="outline">{DAY_LABELS[row.dayOfWeek] ?? "-"}</Badge>
      ),
    },
    {
      key: "shift",
      header: "Jam Shift",
      render: (row) => (
        <span className="text-xs font-medium text-text-primary">
          {row.shiftStart} – {row.shiftEnd} WIB
        </span>
      ),
    },
    {
      key: "grace",
      header: "Toleransi Telat",
      render: (row) => (
        <span className="text-xs text-text-secondary">
          {row.graceMinutes} menit
        </span>
      ),
    },
    {
      key: "actions",
      header: "Aksi",
      headerClassName: "text-right",
      className: "text-right",
      render: (row) => (
        <Button
          variant="ghost"
          size="sm"
          disabled={submitting}
          onClick={() => handleDeleteSchedule(row.id)}
          leftIcon={<Trash2 className="h-3.5 w-3.5 text-danger" />}
        >
          Hapus
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Sesi Absensi"
          value={sessions.length}
          subtitle="Seluruh riwayat sesi tercatat"
          icon={<CalendarClock className="h-5 w-5" />}
          tone="primary"
        />
        <StatCard
          title="Sesi Aktif (Open)"
          value={openCount}
          subtitle="QR Code aktif saat sesi berstatus Open"
          icon={<Play className="h-5 w-5" />}
          tone="success"
        />
        <StatCard
          title="Sesi Terjadwal (Scheduled)"
          value={scheduledCount}
          subtitle="Menunggu dibuka oleh operator"
          icon={<Clock className="h-5 w-5" />}
          tone="warning"
        />
        <StatCard
          title="Sesi Ditutup (Closed)"
          value={closedCount}
          subtitle="Terkunci untuk rekap & payroll"
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="neutral"
        />
      </section>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Manajemen Sesi & Jadwal Absensi</CardTitle>
            <CardDescription>
              Buat, edit, buka, tutup, atau batalkan sesi absensi beserta batas
              waktu keterlambatan (WIB).
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-2 sm:pt-0">
            <Button
              variant={activeTab === "sessions" ? "primary" : "outline"}
              size="sm"
              onClick={() => setActiveTab("sessions")}
            >
              Sesi Absensi ({sessions.length})
            </Button>
            <Button
              variant={activeTab === "schedules" ? "primary" : "outline"}
              size="sm"
              onClick={() => setActiveTab("schedules")}
            >
              Jadwal per Karyawan ({schedules.length})
            </Button>
            {activeTab === "sessions" ? (
              <Button
                size="sm"
                onClick={openCreateModal}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                Buat Sesi
              </Button>
            ) : (
              <Button
                size="sm"
                disabled={employees.length === 0}
                onClick={() => {
                  setSchedEmployeeId(employees[0]?.id ?? "");
                  setScheduleOpen(true);
                }}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                Atur Jadwal Karyawan
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {activeTab === "sessions" ? (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Input
                  placeholder="Cari nama sesi atau pembuat..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  leftAddon={<Search className="h-4 w-4" />}
                />
                <Select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  options={[
                    { label: "Semua Status", value: "all" },
                    { label: "Scheduled (Terjadwal)", value: "scheduled" },
                    { label: "Open (Aktif)", value: "open" },
                    { label: "Closed (Ditutup)", value: "closed" },
                    { label: "Cancelled (Dibatalkan)", value: "cancelled" },
                  ]}
                />
                <DatePicker
                  value={dateFilter}
                  onChange={(e) => {
                    setDateFilter(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filter tanggal kerja"
                />
              </div>

              <Table
                columns={sessionColumns}
                data={paginatedSessions}
                rowKey={(row) => row.id}
                emptyState={
                  <EmptyState
                    title="Belum Ada Sesi Absensi"
                    description="Buat sesi absensi harian pertama agar QR Code dinamis dapat diaktifkan."
                    icon={<CalendarClock className="h-6 w-6" />}
                    action={
                      <Button
                        size="sm"
                        onClick={openCreateModal}
                        leftIcon={<Plus className="h-4 w-4" />}
                      >
                        Buat Sesi Baru
                      </Button>
                    }
                  />
                }
                mobileCardRender={(row) => {
                  const badge = STATUS_BADGE[row.status];
                  return (
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-text-primary">
                            {row.sessionName}
                          </p>
                          <p className="text-xs text-text-secondary">
                            {formatTanggalSingkat(row.workDate)} •{" "}
                            {row.startTimeHHMM}–{row.endTimeHHMM} WIB
                          </p>
                        </div>
                        <Badge variant={badge.variant} dot>
                          {badge.label}
                        </Badge>
                      </div>
                      <p className="text-xs text-text-secondary">
                        Batas Telat:{" "}
                        <strong className="text-text-primary">
                          {row.checkInDeadlineHHMM} WIB
                        </strong>{" "}
                        • {row.attendanceCount} absensi
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {(row.status === "scheduled" ||
                          row.status === "open") && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openEditModal(row)}
                          >
                            Edit
                          </Button>
                        )}
                        {row.status === "scheduled" && (
                          <Button
                            variant="success"
                            size="sm"
                            onClick={() =>
                              setConfirmTransition({
                                session: row,
                                targetStatus: "open",
                              })
                            }
                          >
                            Buka Sesi
                          </Button>
                        )}
                        {row.status === "open" && (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() =>
                              setConfirmTransition({
                                session: row,
                                targetStatus: "closed",
                              })
                            }
                          >
                            Tutup Sesi
                          </Button>
                        )}
                        {(row.status === "scheduled" ||
                          row.status === "open") && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setCancelTarget(row);
                              setCancelReason("");
                            }}
                          >
                            Batalkan
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                }}
              />

              <Pagination
                currentPage={Math.min(page, totalPages)}
                totalPages={totalPages}
                totalItems={filteredSessions.length}
                onPageChange={setPage}
              />
            </>
          ) : (
            <Table
              columns={scheduleColumns}
              data={schedules}
              rowKey={(row) => row.id}
              emptyState={
                <EmptyState
                  title="Belum Ada Jadwal Khusus Karyawan"
                  description="Tambahkan jadwal shift individual per hari bila karyawan memiliki jam kerja berbeda."
                  icon={<Clock className="h-6 w-6" />}
                />
              }
            />
          )}
        </CardContent>
      </Card>

      {/* Modal Buat / Edit Sesi */}
      <Modal
        open={formOpen}
        onClose={() => !submitting && setFormOpen(false)}
        title={editingSession ? "Edit Jadwal Sesi Absensi" : "Buat Sesi Absensi Baru"}
        description="Waktu dicatat dalam zona waktu WIB (Asia/Jakarta)."
      >
        <form onSubmit={handleSaveSession} className="space-y-4">
          <Input
            label="Nama Sesi"
            placeholder="Contoh: Shift Pagi Produksi / Sesi Harian"
            value={sessionName}
            onChange={(e) => setSessionName(e.target.value)}
            required
          />
          <DatePicker
            label="Tanggal Kerja"
            value={workDate}
            onChange={(e) => setWorkDate(e.target.value)}
            required
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input
              label="Jam Mulai (WIB)"
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              required
            />
            <Input
              label="Batas Terlambat (WIB)"
              type="time"
              value={checkInDeadline}
              onChange={(e) => setCheckInDeadline(e.target.value)}
              required
            />
            <Input
              label="Jam Selesai (WIB)"
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setFormOpen(false)}
              disabled={submitting}
            >
              Batal
            </Button>
            <Button type="submit" isLoading={submitting}>
              {editingSession ? "Simpan Perubahan" : "Buat Sesi"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirm Buka / Tutup Sesi */}
      <ConfirmDialog
        open={Boolean(confirmTransition)}
        onClose={() => !submitting && setConfirmTransition(null)}
        onConfirm={handleConfirmOpenClose}
        isLoading={submitting}
        variant={confirmTransition?.targetStatus === "open" ? "primary" : "danger"}
        title={
          confirmTransition?.targetStatus === "open"
            ? "Buka Sesi Absensi?"
            : "Tutup Sesi Absensi?"
        }
        description={
          confirmTransition?.targetStatus === "open"
            ? `Sesi "${confirmTransition.session.sessionName}" akan berstatus Open dan QR Code dinamis siap digunakan karyawan untuk check-in/check-out.`
            : `Sesi "${confirmTransition?.session.sessionName}" akan ditutup permanen dan QR Code tidak dapat dipindai lagi.`
        }
        confirmLabel={
          confirmTransition?.targetStatus === "open"
            ? "Ya, Buka Sesi"
            : "Ya, Tutup Sesi"
        }
      />

      {/* Modal Batalkan Sesi */}
      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => !submitting && setCancelTarget(null)}
        title="Batalkan Sesi Absensi"
        description={cancelTarget?.sessionName}
      >
        <form onSubmit={handleCancelSession} className="space-y-4">
          <Textarea
            label="Alasan Pembatalan Wajib"
            placeholder="Jelaskan alasan pembatalan sesi ini..."
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setCancelTarget(null)}
              disabled={submitting}
            >
              Kembali
            </Button>
            <Button type="submit" variant="danger" isLoading={submitting}>
              Ya, Batalkan Sesi
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Jadwal Karyawan */}
      <Modal
        open={scheduleOpen}
        onClose={() => !submitting && setScheduleOpen(false)}
        title="Atur Jadwal Kerja Karyawan"
        description="Menyimpan atau memperbarui jadwal shift per hari untuk karyawan tertentu."
      >
        <form onSubmit={handleSaveSchedule} className="space-y-4">
          <Select
            label="Karyawan"
            value={schedEmployeeId}
            onChange={(e) => setSchedEmployeeId(e.target.value)}
            options={employees.map((e) => ({
              label: `${e.employeeCode} — ${e.fullName}`,
              value: e.id,
            }))}
            required
          />
          <Select
            label="Hari Kerja"
            value={schedDay}
            onChange={(e) => setSchedDay(e.target.value)}
            options={Object.entries(DAY_LABELS).map(([val, label]) => ({
              label,
              value: val,
            }))}
            required
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input
              label="Jam Masuk"
              type="time"
              value={schedStart}
              onChange={(e) => setSchedStart(e.target.value)}
              required
            />
            <Input
              label="Jam Pulang"
              type="time"
              value={schedEnd}
              onChange={(e) => setSchedEnd(e.target.value)}
              required
            />
            <Input
              label="Toleransi (Menit)"
              type="number"
              min="0"
              max="180"
              value={schedGrace}
              onChange={(e) => setSchedGrace(e.target.value)}
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setScheduleOpen(false)}
              disabled={submitting}
            >
              Batal
            </Button>
            <Button type="submit" isLoading={submitting}>
              Simpan Jadwal
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
