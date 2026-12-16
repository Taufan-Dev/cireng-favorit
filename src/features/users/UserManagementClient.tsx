"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Edit2, Plus, Search, Shield, UserCheck, UserX } from "lucide-react";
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
  useToast,
  type TableColumn,
} from "@/components/ui";
import { ROLE_LABELS } from "@/lib/constants/navigation";
import { formatTanggalSingkat } from "@/lib/utils/format";
import type { UserRole } from "@/types";
import {
  createUserAccountAction,
  updateUserAccountAction,
  type LinkableEmployeeOption,
  type ManagedUserRow,
} from "./actions";

interface UserManagementClientProps {
  initialUsers: ManagedUserRow[];
  employees: LinkableEmployeeOption[];
  currentUserId: string;
}

const ROLE_BADGE_MAP: Record<UserRole, "primary" | "info" | "default"> = {
  super_admin: "primary",
  admin: "info",
  employee: "default",
};

export function UserManagementClient({
  initialUsers,
  employees,
  currentUserId,
}: UserManagementClientProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [search, setSearch] = React.useState("");
  const [roleFilter, setRoleFilter] = React.useState("all");
  const [createOpen, setCreateOpen] = React.useState(false);
  const [editTarget, setEditTarget] = React.useState<ManagedUserRow | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  // Create form state
  const [cName, setCName] = React.useState("");
  const [cEmail, setCEmail] = React.useState("");
  const [cPhone, setCPhone] = React.useState("");
  const [cPassword, setCPassword] = React.useState("");
  const [cRole, setCRole] = React.useState<UserRole>("employee");
  const [cEmployeeId, setCEmployeeId] = React.useState("");

  // Edit form state
  const [eName, setEName] = React.useState("");
  const [ePhone, setEPhone] = React.useState("");
  const [eRole, setERole] = React.useState<UserRole>("employee");
  const [eActive, setEActive] = React.useState(true);
  const [eEmployeeId, setEEmployeeId] = React.useState("");

  const filteredUsers = React.useMemo(() => {
    return initialUsers.filter((u) => {
      const q = search.toLowerCase();
      const matchText =
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.employee?.employeeCode.toLowerCase().includes(q) ?? false);
      const matchRole = roleFilter === "all" || u.role === roleFilter;
      return matchText && matchRole;
    });
  }, [initialUsers, search, roleFilter]);

  const unlinkedEmployeesForCreate = React.useMemo(
    () => employees.filter((e) => !e.profileId),
    [employees]
  );

  const openEditModal = (user: ManagedUserRow) => {
    setEditTarget(user);
    setEName(user.fullName);
    setEPhone(user.phone ?? "");
    setERole(user.role);
    setEActive(user.isActive);
    setEEmployeeId(user.employee?.id ?? "");
  };

  const resetCreateForm = () => {
    setCName("");
    setCEmail("");
    setCPhone("");
    setCPassword("");
    setCRole("employee");
    setCEmployeeId("");
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const res = await createUserAccountAction({
      fullName: cName,
      email: cEmail,
      phone: cPhone,
      password: cPassword,
      role: cRole,
      employeeId: cEmployeeId,
    });
    setSubmitting(false);

    if (!res.success) {
      showToast({ type: "error", title: "Gagal Membuat Akun", description: res.message });
      return;
    }

    showToast({ type: "success", title: "Berhasil", description: res.message });
    setCreateOpen(false);
    resetCreateForm();
    router.refresh();
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;

    setSubmitting(true);
    const res = await updateUserAccountAction({
      userId: editTarget.id,
      fullName: eName,
      phone: ePhone,
      role: eRole,
      isActive: eActive,
      employeeId: eEmployeeId,
    });
    setSubmitting(false);

    if (!res.success) {
      showToast({ type: "error", title: "Gagal Memperbarui Akun", description: res.message });
      return;
    }

    showToast({ type: "success", title: "Berhasil", description: res.message });
    setEditTarget(null);
    router.refresh();
  };

  const columns: TableColumn<ManagedUserRow>[] = [
    {
      key: "user",
      header: "Pengguna",
      render: (row) => (
        <div>
          <p className="font-medium text-text-primary">
            {row.fullName}
            {row.id === currentUserId && (
              <span className="ml-1.5 text-[11px] text-primary font-semibold">
                (Anda)
              </span>
            )}
          </p>
          <p className="text-xs text-text-secondary">{row.email}</p>
        </div>
      ),
    },
    {
      key: "role",
      header: "Role",
      render: (row) => (
        <Badge variant={ROLE_BADGE_MAP[row.role]}>{ROLE_LABELS[row.role]}</Badge>
      ),
    },
    {
      key: "employee",
      header: "Karyawan Terhubung",
      render: (row) =>
        row.employee ? (
          <span className="text-xs font-medium text-text-primary">
            {row.employee.employeeCode} — {row.employee.fullName}
          </span>
        ) : (
          <span className="text-xs text-text-secondary">Belum terhubung</span>
        ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <Badge variant={row.isActive ? "success" : "danger"} dot>
          {row.isActive ? "Aktif" : "Nonaktif"}
        </Badge>
      ),
    },
    {
      key: "created",
      header: "Dibuat",
      render: (row) => (
        <span className="text-xs text-text-secondary">
          {formatTanggalSingkat(row.createdAt)}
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
          variant="outline"
          size="sm"
          onClick={() => openEditModal(row)}
          leftIcon={<Edit2 className="h-3.5 w-3.5" />}
        >
          Kelola
        </Button>
      ),
    },
  ];

  const availableEmployeesForEdit = React.useMemo(() => {
    if (!editTarget) return [];
    return employees.filter(
      (emp) => !emp.profileId || emp.profileId === editTarget.id
    );
  }, [employees, editTarget]);

  return (
    <>
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Manajemen Akun & Role Pengguna</CardTitle>
            <CardDescription>
              Kelola akun login, atur role akses, aktif/nonaktifkan akun, dan
              hubungkan akun dengan data karyawan.
            </CardDescription>
          </div>
          <Button
            onClick={() => setCreateOpen(true)}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Buat Akun Baru
          </Button>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              placeholder="Cari nama, email, atau kode karyawan..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftAddon={<Search className="h-4 w-4" />}
            />
            <Select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              options={[
                { label: "Semua Role", value: "all" },
                { label: "Super Admin", value: "super_admin" },
                { label: "Admin Operasional", value: "admin" },
                { label: "Karyawan", value: "employee" },
              ]}
            />
          </div>

          <Table
            columns={columns}
            data={filteredUsers}
            rowKey={(row) => row.id}
            emptyState={
              <EmptyState
                title="Belum Ada Akun"
                description="Belum ada akun pengguna yang sesuai dengan filter pencarian."
                icon={<Shield className="h-6 w-6" />}
              />
            }
            mobileCardRender={(row) => (
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-sm text-text-primary">
                      {row.fullName}
                    </p>
                    <p className="text-xs text-text-secondary">{row.email}</p>
                  </div>
                  <Badge variant={row.isActive ? "success" : "danger"} dot>
                    {row.isActive ? "Aktif" : "Nonaktif"}
                  </Badge>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <Badge variant={ROLE_BADGE_MAP[row.role]}>
                    {ROLE_LABELS[row.role]}
                  </Badge>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openEditModal(row)}
                    leftIcon={<Edit2 className="h-3.5 w-3.5" />}
                  >
                    Kelola
                  </Button>
                </div>
              </div>
            )}
          />
        </CardContent>
      </Card>

      {/* Modal Tambah Akun */}
      <Modal
        open={createOpen}
        onClose={() => !submitting && setCreateOpen(false)}
        title="Buat Akun Pengguna Baru"
        description="Akun akan dibuat langsung di Supabase Auth dan tercatat ke audit log."
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          <Input
            label="Nama Lengkap"
            value={cName}
            onChange={(e) => setCName(e.target.value)}
            placeholder="Contoh: Rina Marlina"
            required
          />
          <Input
            label="Email"
            type="email"
            value={cEmail}
            onChange={(e) => setCEmail(e.target.value)}
            placeholder="rina@cirengfavorit.id"
            required
          />
          <Input
            label="Nomor Telepon"
            value={cPhone}
            onChange={(e) => setCPhone(e.target.value)}
            placeholder="0812xxxxxxxx"
          />
          <Input
            label="Password Awal"
            type="password"
            value={cPassword}
            onChange={(e) => setCPassword(e.target.value)}
            placeholder="Minimal 8 karakter"
            required
          />
          <Select
            label="Role Akses"
            value={cRole}
            onChange={(e) => setCRole(e.target.value as UserRole)}
            options={[
              { label: "Karyawan (Employee)", value: "employee" },
              { label: "Admin Operasional", value: "admin" },
              { label: "Super Admin", value: "super_admin" },
            ]}
            required
          />
          <Select
            label="Hubungkan ke Karyawan (Opsional)"
            value={cEmployeeId}
            onChange={(e) => setCEmployeeId(e.target.value)}
            options={[
              { label: "-- Tidak dihubungkan dulu --", value: "" },
              ...unlinkedEmployeesForCreate.map((emp) => ({
                label: `${emp.employeeCode} — ${emp.fullName}`,
                value: emp.id,
              })),
            ]}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setCreateOpen(false)}
              disabled={submitting}
            >
              Batal
            </Button>
            <Button type="submit" isLoading={submitting}>
              Simpan Akun
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Kelola / Edit Akun */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => !submitting && setEditTarget(null)}
        title="Kelola Akun Pengguna"
        description={editTarget?.email}
      >
        {editTarget && (
          <form onSubmit={handleUpdateUser} className="space-y-4">
            <Input
              label="Nama Lengkap"
              value={eName}
              onChange={(e) => setEName(e.target.value)}
              required
            />
            <Input
              label="Nomor Telepon"
              value={ePhone}
              onChange={(e) => setEPhone(e.target.value)}
            />
            <Select
              label="Role Akses"
              value={eRole}
              disabled={editTarget.id === currentUserId}
              helperText={
                editTarget.id === currentUserId
                  ? "Role akun Anda sendiri tidak dapat diturunkan."
                  : undefined
              }
              onChange={(e) => setERole(e.target.value as UserRole)}
              options={[
                { label: "Karyawan (Employee)", value: "employee" },
                { label: "Admin Operasional", value: "admin" },
                { label: "Super Admin", value: "super_admin" },
              ]}
              required
            />
            <Select
              label="Status Akun"
              value={eActive ? "active" : "inactive"}
              disabled={editTarget.id === currentUserId}
              onChange={(e) => setEActive(e.target.value === "active")}
              options={[
                { label: "Aktif (Boleh Login)", value: "active" },
                { label: "Nonaktif (Blokir Akses)", value: "inactive" },
              ]}
            />
            <Select
              label="Karyawan Terhubung"
              value={eEmployeeId}
              onChange={(e) => setEEmployeeId(e.target.value)}
              options={[
                { label: "-- Tidak terhubung --", value: "" },
                ...availableEmployeesForEdit.map((emp) => ({
                  label: `${emp.employeeCode} — ${emp.fullName}`,
                  value: emp.id,
                })),
              ]}
            />
            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center gap-1.5 text-xs text-text-secondary">
                {eActive ? (
                  <>
                    <UserCheck className="h-4 w-4 text-success" />
                    <span>Akun dapat mengakses sistem</span>
                  </>
                ) : (
                  <>
                    <UserX className="h-4 w-4 text-danger" />
                    <span>Akses login & RLS diblokir</span>
                  </>
                )}
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => setEditTarget(null)}
                  disabled={submitting}
                >
                  Batal
                </Button>
                <Button type="submit" isLoading={submitting}>
                  Simpan Perubahan
                </Button>
              </div>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
