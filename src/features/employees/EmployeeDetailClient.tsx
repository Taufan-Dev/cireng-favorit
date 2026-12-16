"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarClock,
  Link2,
  MapPin,
  Phone,
  ShieldCheck,
  UserCheck,
  UserX,
  Wallet,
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
  EmptyState,
  Modal,
  Select,
  useToast,
} from "@/components/ui";
import {
  formatRupiah,
  formatTanggal,
  formatTanggalSingkat,
  formatWaktu,
} from "@/lib/utils/format";
import type { EmploymentStatus } from "@/types";
import {
  linkEmployeeAccountAction,
  toggleEmployeeStatusAction,
  type EmployeeDetailData,
  type LinkableProfileOption,
} from "./actions";

interface EmployeeDetailClientProps {
  backHref: string;
  detail: EmployeeDetailData;
  linkableProfiles: LinkableProfileOption[];
}

const STATUS_BADGE: Record<
  EmploymentStatus,
  { label: string; variant: "success" | "warning" | "danger" }
> = {
  active: { label: "Aktif", variant: "success" },
  inactive: { label: "Nonaktif", variant: "warning" },
  resigned: { label: "Resign", variant: "danger" },
};

export function EmployeeDetailClient({
  backHref,
  detail,
  linkableProfiles,
}: EmployeeDetailClientProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const { employee } = detail;

  const [linkOpen, setLinkOpen] = React.useState(false);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [selectedProfileId, setSelectedProfileId] = React.useState(
    employee.profileId ?? ""
  );
  const [submitting, setSubmitting] = React.useState(false);

  const badge = STATUS_BADGE[employee.employmentStatus];

  const availableProfiles = React.useMemo(
    () =>
      linkableProfiles.filter(
        (p) => !p.linkedEmployeeId || p.linkedEmployeeId === employee.id
      ),
    [linkableProfiles, employee.id]
  );

  const handleToggleStatus = async () => {
    const nextStatus: EmploymentStatus =
      employee.employmentStatus === "active" ? "inactive" : "active";

    setSubmitting(true);
    const res = await toggleEmployeeStatusAction({
      id: employee.id,
      employmentStatus: nextStatus,
    });
    setSubmitting(false);

    if (!res.success) {
      showToast({ type: "error", title: "Gagal", description: res.message });
      return;
    }

    showToast({
      type: "success",
      title: "Status Diperbarui",
      description: res.message,
    });
    setConfirmOpen(false);
    router.refresh();
  };

  const handleLinkAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const res = await linkEmployeeAccountAction({
      employeeId: employee.id,
      profileId: selectedProfileId.trim() || null,
    });
    setSubmitting(false);

    if (!res.success) {
      showToast({ type: "error", title: "Gagal", description: res.message });
      return;
    }

    showToast({ type: "success", title: "Berhasil", description: res.message });
    setLinkOpen(false);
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
          Kembali ke Daftar Karyawan
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setLinkOpen(true)}
            leftIcon={<Link2 className="h-4 w-4" />}
          >
            {employee.linkedAccount ? "Ubah Tautan Akun" : "Hubungkan Akun"}
          </Button>
          <Button
            variant={employee.employmentStatus === "active" ? "danger" : "success"}
            size="sm"
            onClick={() => setConfirmOpen(true)}
            leftIcon={
              employee.employmentStatus === "active" ? (
                <UserX className="h-4 w-4" />
              ) : (
                <UserCheck className="h-4 w-4" />
              )
            }
          >
            {employee.employmentStatus === "active"
              ? "Nonaktifkan Karyawan"
              : "Aktifkan Karyawan"}
          </Button>
        </div>
      </div>

      {/* Header Profile Card */}
      <Card>
        <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-primary-soft px-2 py-0.5 font-mono text-xs font-semibold text-primary-dark">
                {employee.employeeCode}
              </span>
              <Badge variant={badge.variant} dot>
                {badge.label}
              </Badge>
            </div>
            <h2 className="text-xl font-bold text-text-primary">
              {employee.fullName}
            </h2>
            <p className="text-sm text-text-secondary">
              {employee.position} • Bergabung sejak{" "}
              {formatTanggal(employee.joinDate)}
            </p>
          </div>

          <div className="space-y-1.5 text-xs text-text-secondary sm:text-right">
            <p className="flex items-center gap-1.5 sm:justify-end">
              <Phone className="h-3.5 w-3.5" />
              {employee.phone || "Belum ada nomor telepon"}
            </p>
            <p className="flex items-center gap-1.5 sm:justify-end">
              <MapPin className="h-3.5 w-3.5" />
              {employee.address || "Belum ada alamat"}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Ringkasan Akun, Gaji & Potongan */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Akun Login Terhubung
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm">
            {employee.linkedAccount ? (
              <div className="space-y-1.5">
                <p className="font-medium text-text-primary">
                  {employee.linkedAccount.email}
                </p>
                <div className="flex items-center gap-2">
                  <Badge variant="info">{employee.linkedAccount.role}</Badge>
                  <Badge
                    variant={
                      employee.linkedAccount.isActive ? "success" : "danger"
                    }
                  >
                    {employee.linkedAccount.isActive ? "Aktif" : "Nonaktif"}
                  </Badge>
                </div>
              </div>
            ) : (
              <p className="text-xs text-text-secondary">
                Belum terhubung dengan akun login aplikasi.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <Wallet className="h-4 w-4 text-success" />
              Pengaturan Gaji Terbaru
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs space-y-1">
            {detail.activeSalarySetting ? (
              <>
                <p className="text-text-secondary">
                  Gaji Pokok:{" "}
                  <strong className="text-text-primary">
                    {formatRupiah(detail.activeSalarySetting.baseSalary)}
                  </strong>
                </p>
                <p className="text-text-secondary">
                  Insentif Harian:{" "}
                  <strong className="text-text-primary">
                    {formatRupiah(detail.activeSalarySetting.dailyIncentive)}
                  </strong>
                </p>
                <p className="text-text-secondary">
                  Berlaku sejak:{" "}
                  {formatTanggalSingkat(detail.activeSalarySetting.effectiveFrom)}
                </p>
              </>
            ) : (
              <p className="text-text-secondary">
                Belum ada pengaturan gaji (diatur Super Admin pada Phase 06).
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Potongan Pending</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            <p className="text-lg font-bold text-text-primary">
              {formatRupiah(detail.pendingDeductionsTotal)}
            </p>
            <p className="text-xs text-text-secondary">
              {detail.pendingDeductionsCount} catatan potongan menunggu payroll
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Histori Absensi Terbaru */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Riwayat Absensi Terbaru</CardTitle>
            <CardDescription>
              10 catatan kehadiran terakhir karyawan ini
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          {detail.recentAttendances.length === 0 ? (
            <EmptyState
              title="Belum Ada Riwayat Absensi"
              description="Karyawan ini belum memiliki catatan kehadiran."
              icon={<CalendarClock className="h-6 w-6" />}
              className="py-8"
            />
          ) : (
            <div className="divide-y divide-border">
              {detail.recentAttendances.map((rec) => (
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
                  <Badge variant="outline">
                    {rec.status}
                    {rec.lateMinutes > 0 ? ` (${rec.lateMinutes}m)` : ""}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Modal
        open={linkOpen}
        onClose={() => !submitting && setLinkOpen(false)}
        title="Hubungkan Akun Pengguna"
        description={`${employee.employeeCode} — ${employee.fullName}`}
      >
        <form onSubmit={handleLinkAccount} className="space-y-4">
          <Select
            label="Pilih Akun Pengguna"
            value={selectedProfileId}
            onChange={(e) => setSelectedProfileId(e.target.value)}
            options={[
              { label: "-- Lepaskan tautan akun --", value: "" },
              ...availableProfiles.map((p) => ({
                label: `${p.fullName} (${p.email} — ${p.role})`,
                value: p.id,
              })),
            ]}
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setLinkOpen(false)}
              disabled={submitting}
            >
              Batal
            </Button>
            <Button type="submit" isLoading={submitting}>
              Simpan Tautan
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => !submitting && setConfirmOpen(false)}
        onConfirm={handleToggleStatus}
        isLoading={submitting}
        variant={employee.employmentStatus === "active" ? "danger" : "primary"}
        title={
          employee.employmentStatus === "active"
            ? "Nonaktifkan Karyawan?"
            : "Aktifkan Kembali Karyawan?"
        }
        description={
          employee.employmentStatus === "active"
            ? `Karyawan ${employee.fullName} akan ditandai nonaktif tanpa menghapus data histori.`
            : `Karyawan ${employee.fullName} akan diaktifkan kembali.`
        }
      />
    </div>
  );
}
