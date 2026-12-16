"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Edit2,
  Eye,
  Link2,
  Plus,
  Search,
  Users,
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
import { formatTanggalSingkat } from "@/lib/utils/format";
import type { EmploymentStatus } from "@/types";
import {
  createEmployeeAction,
  linkEmployeeAccountAction,
  toggleEmployeeStatusAction,
  updateEmployeeAction,
  type EmployeeListRow,
  type LinkableProfileOption,
} from "./actions";

interface EmployeeManagementClientProps {
  basePath: "/super-admin/employees" | "/admin/employees";
  rows: EmployeeListRow[];
  totalItems: number;
  currentPage: number;
  totalPages: number;
  initialSearch: string;
  initialStatus: string;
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

export function EmployeeManagementClient({
  basePath,
  rows,
  totalItems,
  currentPage,
  totalPages,
  initialSearch,
  initialStatus,
  linkableProfiles,
}: EmployeeManagementClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  const [searchInput, setSearchInput] = React.useState(initialSearch);
  const [statusFilter, setStatusFilter] = React.useState(initialStatus);

  // Modal states
  const [formOpen, setFormOpen] = React.useState(false);
  const [editingRow, setEditingRow] = React.useState<EmployeeListRow | null>(null);
  const [linkTarget, setLinkTarget] = React.useState<EmployeeListRow | null>(null);
  const [statusTarget, setStatusTarget] = React.useState<EmployeeListRow | null>(
    null
  );
  const [submitting, setSubmitting] = React.useState(false);

  // Form fields
  const [employeeCode, setEmployeeCode] = React.useState("");
  const [fullName, setFullName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [position, setPosition] = React.useState("");
  const [joinDate, setJoinDate] = React.useState("2026-01-01");
  const [employmentStatus, setEmploymentStatus] =
    React.useState<EmploymentStatus>("active");
  const [profileId, setProfileId] = React.useState("");

  // Link modal state
  const [selectedLinkProfileId, setSelectedLinkProfileId] = React.useState("");

  const pushFilters = (next: {
    search?: string;
    status?: string;
    page?: number;
  }) => {
    const params = new URLSearchParams(searchParams.toString());
    const q = next.search ?? searchInput;
    const st = next.status ?? statusFilter;
    const pg = next.page ?? 1;

    if (q.trim()) params.set("q", q.trim());
    else params.delete("q");

    if (st && st !== "all") params.set("status", st);
    else params.delete("status");

    if (pg > 1) params.set("page", String(pg));
    else params.delete("page");

    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const openCreateModal = () => {
    setEditingRow(null);
    setEmployeeCode("");
    setFullName("");
    setPhone("");
    setAddress("");
    setPosition("");
    setJoinDate(new Date().toISOString().slice(0, 10));
    setEmploymentStatus("active");
    setProfileId("");
    setFormOpen(true);
  };

  const openEditModal = (row: EmployeeListRow) => {
    setEditingRow(row);
    setEmployeeCode(row.employeeCode);
    setFullName(row.fullName);
    setPhone(row.phone ?? "");
    setAddress(row.address ?? "");
    setPosition(row.position);
    setJoinDate(row.joinDate);
    setEmploymentStatus(row.employmentStatus);
    setProfileId(row.profileId ?? "");
    setFormOpen(true);
  };

  const openLinkModal = (row: EmployeeListRow) => {
    setLinkTarget(row);
    setSelectedLinkProfileId(row.profileId ?? "");
  };

  const handleSaveEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    const payload = {
      employeeCode,
      fullName,
      phone,
      address,
      position,
      joinDate,
      employmentStatus,
      profileId,
    };

    const res = editingRow
      ? await updateEmployeeAction({ ...payload, id: editingRow.id })
      : await createEmployeeAction(payload);

    setSubmitting(false);

    if (!res.success) {
      showToast({
        type: "error",
        title: editingRow ? "Gagal Memperbarui" : "Gagal Menambahkan",
        description: res.message,
      });
      return;
    }

    showToast({ type: "success", title: "Berhasil", description: res.message });
    setFormOpen(false);
    router.refresh();
  };

  const handleToggleStatus = async () => {
    if (!statusTarget) return;
    const nextStatus: EmploymentStatus =
      statusTarget.employmentStatus === "active" ? "inactive" : "active";

    setSubmitting(true);
    const res = await toggleEmployeeStatusAction({
      id: statusTarget.id,
      employmentStatus: nextStatus,
    });
    setSubmitting(false);

    if (!res.success) {
      showToast({ type: "error", title: "Gagal", description: res.message });
      return;
    }

    showToast({ type: "success", title: "Status Diperbarui", description: res.message });
    setStatusTarget(null);
    router.refresh();
  };

  const handleSaveLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkTarget) return;

    setSubmitting(true);
    const res = await linkEmployeeAccountAction({
      employeeId: linkTarget.id,
      profileId: selectedLinkProfileId.trim() || null,
    });
    setSubmitting(false);

    if (!res.success) {
      showToast({ type: "error", title: "Gagal Menautkan Akun", description: res.message });
      return;
    }

    showToast({ type: "success", title: "Berhasil", description: res.message });
    setLinkTarget(null);
    router.refresh();
  };

  const availableProfilesForForm = React.useMemo(() => {
    return linkableProfiles.filter(
      (p) => !p.linkedEmployeeId || p.linkedEmployeeId === editingRow?.id
    );
  }, [linkableProfiles, editingRow]);

  const availableProfilesForLink = React.useMemo(() => {
    return linkableProfiles.filter(
      (p) => !p.linkedEmployeeId || p.linkedEmployeeId === linkTarget?.id
    );
  }, [linkableProfiles, linkTarget]);

  const columns: TableColumn<EmployeeListRow>[] = [
    {
      key: "code",
      header: "Kode",
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-primary-dark">
          {row.employeeCode}
        </span>
      ),
    },
    {
      key: "name",
      header: "Nama & Jabatan",
      render: (row) => (
        <div>
          <Link
            href={`${basePath}/${row.id}`}
            className="font-semibold text-text-primary hover:text-primary hover:underline"
          >
            {row.fullName}
          </Link>
          <p className="text-xs text-text-secondary">
            {row.position} {row.phone ? `• ${row.phone}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "joinDate",
      header: "Bergabung",
      render: (row) => (
        <span className="text-xs text-text-secondary">
          {formatTanggalSingkat(row.joinDate)}
        </span>
      ),
    },
    {
      key: "account",
      header: "Akun Terhubung",
      render: (row) =>
        row.linkedAccount ? (
          <div className="space-y-0.5">
            <p className="text-xs font-medium text-text-primary">
              {row.linkedAccount.email}
            </p>
            <Badge variant={row.linkedAccount.isActive ? "info" : "danger"}>
              {row.linkedAccount.role}
            </Badge>
          </div>
        ) : (
          <span className="text-xs text-text-secondary">Belum terhubung</span>
        ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => {
        const badge = STATUS_BADGE[row.employmentStatus];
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
        <div className="inline-flex items-center justify-end gap-1.5">
          <Link
            href={`${basePath}/${row.id}`}
            className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-text-primary hover:bg-surface-muted"
          >
            <Eye className="h-3.5 w-3.5" />
            Detail
          </Link>
          <Button
            variant="outline"
            size="sm"
            onClick={() => openEditModal(row)}
            leftIcon={<Edit2 className="h-3.5 w-3.5" />}
          >
            Edit
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => openLinkModal(row)}
            title="Hubungkan Akun"
            leftIcon={<Link2 className="h-3.5 w-3.5" />}
          >
            Akun
          </Button>
          <Button
            variant={row.employmentStatus === "active" ? "outline" : "success"}
            size="sm"
            onClick={() => setStatusTarget(row)}
          >
            {row.employmentStatus === "active" ? "Nonaktifkan" : "Aktifkan"}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Manajemen Data Karyawan</CardTitle>
            <CardDescription>
              Kelola data induk karyawan, status keaktifan, dan keterhubungan
              akun login.
            </CardDescription>
          </div>
          <Button
            onClick={openCreateModal}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Tambah Karyawan
          </Button>
        </CardHeader>

        <CardContent className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              pushFilters({ search: searchInput, status: statusFilter, page: 1 });
            }}
            className="grid grid-cols-1 gap-3 sm:grid-cols-4"
          >
            <div className="sm:col-span-2">
              <Input
                placeholder="Cari kode, nama, jabatan, atau nomor HP..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                leftAddon={<Search className="h-4 w-4" />}
              />
            </div>
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                pushFilters({
                  search: searchInput,
                  status: e.target.value,
                  page: 1,
                });
              }}
              options={[
                { label: "Semua Status", value: "all" },
                { label: "Aktif", value: "active" },
                { label: "Nonaktif", value: "inactive" },
                { label: "Resign", value: "resigned" },
              ]}
            />
            <Button type="submit" variant="secondary">
              Terapkan Filter
            </Button>
          </form>

          <Table
            columns={columns}
            data={rows}
            rowKey={(row) => row.id}
            emptyState={
              <EmptyState
                title="Belum Ada Data Karyawan"
                description="Tambahkan data karyawan pertama atau ubah filter pencarian Anda."
                icon={<Users className="h-6 w-6" />}
                action={
                  <Button
                    size="sm"
                    onClick={openCreateModal}
                    leftIcon={<Plus className="h-4 w-4" />}
                  >
                    Tambah Karyawan
                  </Button>
                }
              />
            }
            mobileCardRender={(row) => {
              const badge = STATUS_BADGE[row.employmentStatus];
              return (
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-[11px] font-semibold text-primary-dark">
                        {row.employeeCode}
                      </span>
                      <p className="font-semibold text-sm text-text-primary">
                        {row.fullName}
                      </p>
                      <p className="text-xs text-text-secondary">
                        {row.position}
                      </p>
                    </div>
                    <Badge variant={badge.variant} dot>
                      {badge.label}
                    </Badge>
                  </div>
                  <div className="text-xs text-text-secondary space-y-1">
                    <p>Bergabung: {formatTanggalSingkat(row.joinDate)}</p>
                    <p>
                      Akun:{" "}
                      {row.linkedAccount
                        ? row.linkedAccount.email
                        : "Belum terhubung"}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Link
                      href={`${basePath}/${row.id}`}
                      className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-text-primary"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Detail
                    </Link>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openEditModal(row)}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openLinkModal(row)}
                    >
                      Akun
                    </Button>
                    <Button
                      variant={
                        row.employmentStatus === "active"
                          ? "outline"
                          : "success"
                      }
                      size="sm"
                      onClick={() => setStatusTarget(row)}
                    >
                      {row.employmentStatus === "active"
                        ? "Nonaktifkan"
                        : "Aktifkan"}
                    </Button>
                  </div>
                </div>
              );
            }}
          />

          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={totalItems}
            onPageChange={(nextPage) => pushFilters({ page: nextPage })}
          />
        </CardContent>
      </Card>

      {/* Modal Tambah / Edit Karyawan */}
      <Modal
        open={formOpen}
        onClose={() => !submitting && setFormOpen(false)}
        title={editingRow ? "Edit Data Karyawan" : "Tambah Karyawan Baru"}
        description="Pastikan kode karyawan unik dan seluruh informasi kerja sudah benar."
        size="lg"
      >
        <form onSubmit={handleSaveEmployee} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Kode Karyawan"
              placeholder="Contoh: CF-004"
              value={employeeCode}
              onChange={(e) => setEmployeeCode(e.target.value)}
              required
            />
            <Input
              label="Nama Lengkap"
              placeholder="Nama lengkap karyawan"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
            <Input
              label="Jabatan / Posisi"
              placeholder="Contoh: Produksi / Kasir"
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              required
            />
            <Input
              label="Nomor Telepon"
              placeholder="0812xxxxxxxx"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <DatePicker
              label="Tanggal Bergabung"
              value={joinDate}
              onChange={(e) => setJoinDate(e.target.value)}
              required
            />
            <Select
              label="Status Kepegawaian"
              value={employmentStatus}
              onChange={(e) =>
                setEmploymentStatus(e.target.value as EmploymentStatus)
              }
              options={[
                { label: "Aktif", value: "active" },
                { label: "Nonaktif", value: "inactive" },
                { label: "Resign", value: "resigned" },
              ]}
              required
            />
          </div>

          <Textarea
            label="Alamat"
            placeholder="Alamat tempat tinggal karyawan..."
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />

          <Select
            label="Hubungkan Akun Login (Opsional)"
            value={profileId}
            onChange={(e) => setProfileId(e.target.value)}
            options={[
              { label: "-- Belum dihubungkan --", value: "" },
              ...availableProfilesForForm.map((p) => ({
                label: `${p.fullName} (${p.email} — ${p.role})`,
                value: p.id,
              })),
            ]}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setFormOpen(false)}
              disabled={submitting}
            >
              Batal
            </Button>
            <Button type="submit" isLoading={submitting}>
              {editingRow ? "Simpan Perubahan" : "Simpan Karyawan"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Hubungkan Akun */}
      <Modal
        open={Boolean(linkTarget)}
        onClose={() => !submitting && setLinkTarget(null)}
        title="Hubungkan Akun Pengguna"
        description={
          linkTarget
            ? `${linkTarget.employeeCode} — ${linkTarget.fullName}`
            : undefined
        }
      >
        {linkTarget && (
          <form onSubmit={handleSaveLink} className="space-y-4">
            <Select
              label="Pilih Akun Pengguna"
              value={selectedLinkProfileId}
              onChange={(e) => setSelectedLinkProfileId(e.target.value)}
              helperText="Satu akun hanya dapat terhubung dengan maksimal satu karyawan."
              options={[
                { label: "-- Lepaskan tautan akun --", value: "" },
                ...availableProfilesForLink.map((p) => ({
                  label: `${p.fullName} (${p.email} — ${p.role})`,
                  value: p.id,
                })),
              ]}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="outline"
                onClick={() => setLinkTarget(null)}
                disabled={submitting}
              >
                Batal
              </Button>
              <Button type="submit" isLoading={submitting}>
                Simpan Tautan
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Dialog Konfirmasi Aktivasi / Nonaktifkan */}
      <ConfirmDialog
        open={Boolean(statusTarget)}
        onClose={() => !submitting && setStatusTarget(null)}
        onConfirm={handleToggleStatus}
        isLoading={submitting}
        variant={
          statusTarget?.employmentStatus === "active" ? "danger" : "primary"
        }
        title={
          statusTarget?.employmentStatus === "active"
            ? "Nonaktifkan Karyawan?"
            : "Aktifkan Kembali Karyawan?"
        }
        description={
          statusTarget?.employmentStatus === "active"
            ? `Karyawan ${statusTarget.fullName} (${statusTarget.employeeCode}) akan berstatus nonaktif. Seluruh histori absensi dan penggajian tetap tersimpan aman.`
            : `Karyawan ${statusTarget?.fullName} (${statusTarget?.employeeCode}) akan diaktifkan kembali.`
        }
        confirmLabel={
          statusTarget?.employmentStatus === "active"
            ? "Ya, Nonaktifkan"
            : "Ya, Aktifkan"
        }
      />
    </>
  );
}
