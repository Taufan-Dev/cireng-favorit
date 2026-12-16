"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Ban,
  Edit2,
  FileWarning,
  MinusCircle,
  Plus,
  Search,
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
import { formatRupiah, formatTanggalSingkat } from "@/lib/utils/format";
import type { DeductionStatus, DeductionType } from "@/types";
import {
  createDeductionAction,
  updateDeductionAction,
  voidDeductionAction,
  type DeductionEmployeeOption,
  type DeductionRow,
} from "./actions";

interface DeductionManagementClientProps {
  rows: DeductionRow[];
  employees: DeductionEmployeeOption[];
  pendingTotal: number;
  appliedTotal: number;
}

const TYPE_LABELS: Record<
  DeductionType,
  { label: string; variant: "warning" | "danger" | "info" | "default" }
> = {
  late: { label: "Keterlambatan", variant: "warning" },
  absence: { label: "Ketidakhadiran", variant: "danger" },
  loan: { label: "Kasbon", variant: "info" },
  other: { label: "Lainnya", variant: "default" },
};

const STATUS_BADGE: Record<
  DeductionStatus,
  { label: string; variant: "warning" | "success" | "default" }
> = {
  pending: { label: "Pending (Menunggu Payroll)", variant: "warning" },
  applied: { label: "Applied (Sudah Masuk Payroll)", variant: "success" },
  void: { label: "Void (Dibatalkan)", variant: "default" },
};

const PAGE_SIZE = 10;

export function DeductionManagementClient({
  rows,
  employees,
  pendingTotal,
  appliedTotal,
}: DeductionManagementClientProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [search, setSearch] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [employeeFilter, setEmployeeFilter] = React.useState("all");
  const [page, setPage] = React.useState(1);

  // Modal Create/Edit
  const [formOpen, setFormOpen] = React.useState(false);
  const [editingRow, setEditingRow] = React.useState<DeductionRow | null>(null);
  const [employeeId, setEmployeeId] = React.useState("");
  const [deductionType, setDeductionType] =
    React.useState<DeductionType>("loan");
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [amount, setAmount] = React.useState("");
  const [deductionDate, setDeductionDate] = React.useState("");
  const [payrollPeriodStart, setPayrollPeriodStart] = React.useState("");
  const [payrollPeriodEnd, setPayrollPeriodEnd] = React.useState("");

  // Modal Void
  const [voidTarget, setVoidTarget] = React.useState<DeductionRow | null>(null);
  const [voidReason, setVoidReason] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  const filtered = React.useMemo(() => {
    const q = search.toLowerCase();
    return rows.filter((row) => {
      const matchType =
        typeFilter === "all" || row.deductionType === typeFilter;
      const matchStatus = statusFilter === "all" || row.status === statusFilter;
      const matchEmp =
        employeeFilter === "all" || row.employeeId === employeeFilter;
      const matchText =
        !q ||
        row.title.toLowerCase().includes(q) ||
        row.description.toLowerCase().includes(q) ||
        row.employeeName.toLowerCase().includes(q) ||
        row.employeeCode.toLowerCase().includes(q);
      return matchType && matchStatus && matchEmp && matchText;
    });
  }, [rows, search, typeFilter, statusFilter, employeeFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginatedRows = React.useMemo(() => {
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page, totalPages]);

  const openCreateModal = () => {
    setEditingRow(null);
    setEmployeeId(employees[0]?.id ?? "");
    setDeductionType("loan");
    setTitle("");
    setDescription("");
    setAmount("");
    setDeductionDate(new Date().toISOString().slice(0, 10));
    setPayrollPeriodStart("");
    setPayrollPeriodEnd("");
    setFormOpen(true);
  };

  const openEditModal = (row: DeductionRow) => {
    setEditingRow(row);
    setEmployeeId(row.employeeId);
    setDeductionType(row.deductionType);
    setTitle(row.title);
    setDescription(row.description);
    setAmount(String(row.amount));
    setDeductionDate(row.deductionDate);
    setPayrollPeriodStart(row.payrollPeriodStart ?? "");
    setPayrollPeriodEnd(row.payrollPeriodEnd ?? "");
    setFormOpen(true);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    const payload = {
      employeeId,
      deductionType,
      title,
      description,
      amount: Number(amount),
      deductionDate,
      payrollPeriodStart,
      payrollPeriodEnd,
    };

    const res = editingRow
      ? await updateDeductionAction({ ...payload, id: editingRow.id })
      : await createDeductionAction(payload);

    setSubmitting(false);

    if (!res.success) {
      showToast({
        type: "error",
        title: editingRow ? "Gagal Mengoreksi Potongan" : "Gagal Mencatat",
        description: res.message,
      });
      return;
    }

    showToast({ type: "success", title: "Berhasil", description: res.message });
    setFormOpen(false);
    router.refresh();
  };

  const handleVoid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voidTarget) return;

    setSubmitting(true);
    const res = await voidDeductionAction({
      id: voidTarget.id,
      voidReason,
    });
    setSubmitting(false);

    if (!res.success) {
      showToast({
        type: "error",
        title: "Gagal Membatalkan Potongan",
        description: res.message,
      });
      return;
    }

    showToast({ type: "success", title: "Dibatalkan", description: res.message });
    setVoidTarget(null);
    setVoidReason("");
    router.refresh();
  };

  const columns: TableColumn<DeductionRow>[] = [
    {
      key: "date",
      header: "Tanggal",
      render: (row) => (
        <span className="text-xs text-text-secondary whitespace-nowrap">
          {formatTanggalSingkat(row.deductionDate)}
        </span>
      ),
    },
    {
      key: "employee",
      header: "Karyawan",
      render: (row) => (
        <div>
          <p className="font-semibold text-text-primary">{row.employeeName}</p>
          <p className="text-xs text-text-secondary">{row.employeeCode}</p>
        </div>
      ),
    },
    {
      key: "detail",
      header: "Kategori & Keterangan",
      render: (row) => {
        const typeBadge = TYPE_LABELS[row.deductionType];
        return (
          <div className="space-y-1 max-w-sm">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Badge variant={typeBadge.variant}>{typeBadge.label}</Badge>
              <span className="font-medium text-text-primary text-xs">
                {row.title}
              </span>
            </div>
            <p className="text-xs text-text-secondary leading-relaxed">
              {row.description}
            </p>
            <p className="text-[11px] text-text-secondary">
              Pencatat: {row.createdByName}
            </p>
          </div>
        );
      },
    },
    {
      key: "amount",
      header: "Nominal",
      render: (row) => (
        <span className="font-semibold text-danger whitespace-nowrap">
          {formatRupiah(row.amount)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => {
        const statusBadge = STATUS_BADGE[row.status];
        return (
          <Badge variant={statusBadge.variant} dot>
            {statusBadge.label}
          </Badge>
        );
      },
    },
    {
      key: "actions",
      header: "Aksi",
      headerClassName: "text-right",
      className: "text-right",
      render: (row) =>
        row.status === "pending" ? (
          <div className="inline-flex items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => openEditModal(row)}
              leftIcon={<Edit2 className="h-3.5 w-3.5" />}
            >
              Koreksi
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setVoidTarget(row);
                setVoidReason("");
              }}
              leftIcon={<Ban className="h-3.5 w-3.5 text-danger" />}
            >
              Void
            </Button>
          </div>
        ) : (
          <span className="text-xs text-text-secondary">Terkunci</span>
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title="Potongan Pending"
          value={formatRupiah(pendingTotal)}
          subtitle="Siap dihitung pada payroll berikutnya"
          icon={<FileWarning className="h-5 w-5" />}
          tone="warning"
        />
        <StatCard
          title="Potongan Applied"
          value={formatRupiah(appliedTotal)}
          subtitle="Sudah masuk payroll published (terkunci)"
          icon={<Wallet className="h-5 w-5" />}
          tone="success"
        />
        <StatCard
          title="Total Catatan Potongan"
          value={rows.length}
          subtitle="Semua wajib memiliki kategori & keterangan"
          icon={<MinusCircle className="h-5 w-5" />}
          tone="danger"
        />
      </section>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Manajemen Potongan Gaji</CardTitle>
            <CardDescription>
              Setiap potongan wajib disertai kategori (`late`, `absence`,
              `loan`, `other`) dan keterangan yang spesifik.
            </CardDescription>
          </div>
          <Button
            onClick={openCreateModal}
            disabled={employees.length === 0}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Catat Potongan
          </Button>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Input
              placeholder="Cari nama, kode, judul, atau alasan..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              leftAddon={<Search className="h-4 w-4" />}
            />
            <Select
              value={employeeFilter}
              onChange={(e) => {
                setEmployeeFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { label: "Semua Karyawan", value: "all" },
                ...employees.map((emp) => ({
                  label: `${emp.employeeCode} — ${emp.fullName}`,
                  value: emp.id,
                })),
              ]}
            />
            <Select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { label: "Semua Kategori", value: "all" },
                { label: "Keterlambatan (Late)", value: "late" },
                { label: "Ketidakhadiran (Absence)", value: "absence" },
                { label: "Kasbon (Loan)", value: "loan" },
                { label: "Lainnya (Other)", value: "other" },
              ]}
            />
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { label: "Semua Status", value: "all" },
                { label: "Pending", value: "pending" },
                { label: "Applied", value: "applied" },
                { label: "Void", value: "void" },
              ]}
            />
          </div>

          <Table
            columns={columns}
            data={paginatedRows}
            rowKey={(row) => row.id}
            emptyState={
              <EmptyState
                title="Belum Ada Catatan Potongan"
                description="Belum ada transaksi potongan yang cocok dengan filter Anda."
                icon={<MinusCircle className="h-6 w-6" />}
              />
            }
            mobileCardRender={(row) => {
              const typeBadge = TYPE_LABELS[row.deductionType];
              const statusBadge = STATUS_BADGE[row.status];
              return (
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-text-primary">
                        {row.title}
                      </p>
                      <p className="text-xs text-text-secondary">
                        {row.employeeCode} — {row.employeeName}
                      </p>
                    </div>
                    <span className="text-sm font-bold text-danger">
                      {formatRupiah(row.amount)}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant={typeBadge.variant}>{typeBadge.label}</Badge>
                    <Badge variant={statusBadge.variant}>
                      {statusBadge.label}
                    </Badge>
                  </div>
                  <p className="text-xs text-text-secondary">
                    {row.description}
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-text-secondary">
                    <span>{formatTanggalSingkat(row.deductionDate)}</span>
                    {row.status === "pending" && (
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEditModal(row)}
                        >
                          Koreksi
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setVoidTarget(row);
                            setVoidReason("");
                          }}
                        >
                          Void
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              );
            }}
          />

          <Pagination
            currentPage={Math.min(page, totalPages)}
            totalPages={totalPages}
            totalItems={filtered.length}
            onPageChange={setPage}
          />
        </CardContent>
      </Card>

      {/* Modal Tambah / Koreksi Potongan */}
      <Modal
        open={formOpen}
        onClose={() => !submitting && setFormOpen(false)}
        title={editingRow ? "Koreksi Potongan (Pending)" : "Catat Potongan Baru"}
        description="Potongan tidak boleh hanya berupa angka; wajib mencantumkan keterangan yang jelas."
        size="lg"
      >
        <form onSubmit={handleSubmitForm} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Karyawan"
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              options={employees.map((emp) => ({
                label: `${emp.employeeCode} — ${emp.fullName}`,
                value: emp.id,
              }))}
              required
            />
            <Select
              label="Kategori Potongan"
              value={deductionType}
              onChange={(e) =>
                setDeductionType(e.target.value as DeductionType)
              }
              options={[
                { label: "Kasbon (Loan)", value: "loan" },
                { label: "Keterlambatan (Late)", value: "late" },
                { label: "Ketidakhadiran (Absence)", value: "absence" },
                { label: "Lainnya (Other)", value: "other" },
              ]}
              required
            />
            <Input
              label="Nama Potongan"
              placeholder="Misal: Pengembalian Kasbon / Terlambat 15 Menit"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
            <Input
              label="Nominal Potongan (Rp)"
              type="number"
              min="1"
              step="100"
              placeholder="Contoh: 50000"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>

          <Textarea
            label="Keterangan / Alasan Wajib"
            placeholder="Jelaskan secara spesifik alasan potongan ini (minimal 5 karakter)..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <DatePicker
              label="Tanggal Potongan"
              value={deductionDate}
              onChange={(e) => setDeductionDate(e.target.value)}
              required
            />
            <DatePicker
              label="Awal Periode Payroll (Opsional)"
              value={payrollPeriodStart}
              onChange={(e) => setPayrollPeriodStart(e.target.value)}
            />
            <DatePicker
              label="Akhir Periode Payroll (Opsional)"
              value={payrollPeriodEnd}
              onChange={(e) => setPayrollPeriodEnd(e.target.value)}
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
              {editingRow ? "Simpan Koreksi" : "Simpan Potongan"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Void Potongan */}
      <Modal
        open={Boolean(voidTarget)}
        onClose={() => !submitting && setVoidTarget(null)}
        title="Batalkan Potongan (Void)"
        description={
          voidTarget
            ? `${voidTarget.title} — ${formatRupiah(voidTarget.amount)} (${
                voidTarget.employeeName
              })`
            : undefined
        }
      >
        <form onSubmit={handleVoid} className="space-y-4">
          <Textarea
            label="Alasan Pembatalan Wajib"
            placeholder="Jelaskan alasan pembatalan potongan ini..."
            value={voidReason}
            onChange={(e) => setVoidReason(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setVoidTarget(null)}
              disabled={submitting}
            >
              Batal
            </Button>
            <Button type="submit" variant="danger" isLoading={submitting}>
              Ya, Batalkan (Void)
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
