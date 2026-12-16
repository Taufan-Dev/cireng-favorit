"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { FileEdit, Plus, Search } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Modal,
  Select,
  Table,
  Textarea,
  useToast,
  type TableColumn,
} from "@/components/ui";
import { formatTanggalSingkat, formatWaktu } from "@/lib/utils/format";
import type { AttendanceStatus } from "@/types";
import {
  correctAttendanceAction,
  type AttendanceAdjustmentRow,
} from "./actions";

interface AttendanceAdjustmentsClientProps {
  adjustments: AttendanceAdjustmentRow[];
  employees: { id: string; employeeCode: string; fullName: string }[];
  sessions: { id: string; sessionName: string; workDate: string }[];
}

export function AttendanceAdjustmentsClient({
  adjustments,
  employees,
  sessions,
}: AttendanceAdjustmentsClientProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [search, setSearch] = React.useState("");
  const [modalOpen, setModalOpen] = React.useState(false);
  const [employeeId, setEmployeeId] = React.useState(employees[0]?.id ?? "");
  const [sessionId, setSessionId] = React.useState(sessions[0]?.id ?? "");
  const [newStatus, setNewStatus] =
    React.useState<AttendanceStatus>("permission");
  const [newCheckInTime, setNewCheckInTime] = React.useState("");
  const [newCheckOutTime, setNewCheckOutTime] = React.useState("");
  const [lateMinutes, setLateMinutes] = React.useState("0");
  const [reason, setReason] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  const filtered = React.useMemo(() => {
    const q = search.toLowerCase();
    return adjustments.filter(
      (a) =>
        !q ||
        a.employeeName.toLowerCase().includes(q) ||
        a.employeeCode.toLowerCase().includes(q) ||
        a.reason.toLowerCase().includes(q) ||
        a.sessionName.toLowerCase().includes(q)
    );
  }, [adjustments, search]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    const res = await correctAttendanceAction({
      employeeId,
      sessionId,
      newStatus,
      newCheckInTime,
      newCheckOutTime,
      lateMinutes: Number(lateMinutes) || 0,
      reason,
    });

    setSubmitting(false);
    if (!res.success) {
      showToast({
        type: "error",
        title: "Gagal Menyimpan Koreksi",
        description: res.message,
      });
      return;
    }

    showToast({ type: "success", title: "Berhasil", description: res.message });
    setModalOpen(false);
    setReason("");
    router.refresh();
  };

  const columns: TableColumn<AttendanceAdjustmentRow>[] = [
    {
      key: "when",
      header: "Waktu Koreksi",
      render: (row) => (
        <div className="text-xs">
          <p className="font-medium text-text-primary">
            {formatTanggalSingkat(row.createdAt)}
          </p>
          <p className="text-text-secondary">{formatWaktu(row.createdAt)}</p>
        </div>
      ),
    },
    {
      key: "emp",
      header: "Karyawan & Sesi",
      render: (row) => (
        <div>
          <p className="font-semibold text-text-primary">
            {row.employeeCode} — {row.employeeName}
          </p>
          <p className="text-xs text-text-secondary">
            {row.sessionName} ({formatTanggalSingkat(row.workDate)})
          </p>
        </div>
      ),
    },
    {
      key: "change",
      header: "Perubahan Status",
      render: (row) => (
        <div className="flex items-center gap-1.5 text-xs">
          <Badge variant="default">{row.previousStatus}</Badge>
          <span>→</span>
          <Badge variant="primary">{row.newStatus}</Badge>
        </div>
      ),
    },
    {
      key: "reason",
      header: "Alasan & Operator",
      render: (row) => (
        <div className="text-xs max-w-sm">
          <p className="text-text-primary">{row.reason}</p>
          <p className="text-text-secondary mt-0.5">
            Oleh: {row.adjustedByName}
          </p>
        </div>
      ),
    },
  ];

  return (
    <>
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Koreksi & Riwayat Penyesuaian Absensi</CardTitle>
            <CardDescription>
              Setiap koreksi atau pencatatan manual (izin, sakit, alpa, lupa
              scan) wajib menyertakan alasan dan tercatat permanen.
            </CardDescription>
          </div>
          <Button
            onClick={() => setModalOpen(true)}
            disabled={employees.length === 0 || sessions.length === 0}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Input / Koreksi Absensi
          </Button>
        </CardHeader>

        <CardContent className="space-y-4">
          <Input
            placeholder="Cari karyawan, sesi, atau alasan koreksi..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leftAddon={<Search className="h-4 w-4" />}
          />

          <Table
            columns={columns}
            data={filtered}
            rowKey={(row) => row.id}
            emptyState={
              <EmptyState
                title="Belum Ada Riwayat Koreksi"
                description="Seluruh perubahan status atau jam absensi manual akan terdokumentasi di sini."
                icon={<FileEdit className="h-6 w-6" />}
              />
            }
          />
        </CardContent>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => !submitting && setModalOpen(false)}
        title="Input / Koreksi Absensi Manual"
        description="Gunakan form ini untuk mencatat izin, sakit, alpa, atau mengoreksi jam check-in/check-out."
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Karyawan"
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              options={employees.map((e) => ({
                label: `${e.employeeCode} — ${e.fullName}`,
                value: e.id,
              }))}
              required
            />
            <Select
              label="Sesi Absensi"
              value={sessionId}
              onChange={(e) => setSessionId(e.target.value)}
              options={sessions.map((s) => ({
                label: `${formatTanggalSingkat(s.workDate)} — ${s.sessionName}`,
                value: s.id,
              }))}
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <Select
              label="Status Kehadiran"
              value={newStatus}
              onChange={(e) =>
                setNewStatus(e.target.value as AttendanceStatus)
              }
              options={[
                { label: "Izin (Permission)", value: "permission" },
                { label: "Sakit (Sick)", value: "sick" },
                { label: "Tidak Hadir (Absent)", value: "absent" },
                { label: "Hadir (Present)", value: "present" },
                { label: "Terlambat (Late)", value: "late" },
              ]}
              required
            />
            <Input
              label="Jam Check-in (Opsional)"
              type="time"
              value={newCheckInTime}
              onChange={(e) => setNewCheckInTime(e.target.value)}
            />
            <Input
              label="Jam Check-out (Opsional)"
              type="time"
              value={newCheckOutTime}
              onChange={(e) => setNewCheckOutTime(e.target.value)}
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
            label="Alasan / Keterangan Wajib"
            placeholder="Misal: Karyawan sakit disertai surat dokter / lupa scan check-out..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setModalOpen(false)}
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
    </>
  );
}
