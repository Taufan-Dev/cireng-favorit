"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Banknote,
  CalendarPlus,
  Eye,
  Plus,
  Sparkles,
  Trash2,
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
  Select,
  Table,
  Textarea,
  useToast,
  type TableColumn,
} from "@/components/ui";
import { StatCard } from "@/components/dashboard/StatCard";
import { formatRupiah, formatTanggalSingkat } from "@/lib/utils/format";
import type { PayrollStatus } from "@/types";
import {
  createPayrollDraftAction,
  deleteDailyEarningAction,
  upsertDailyEarningAction,
  type DailyEarningRow,
  type PayrollListRow,
} from "./actions";

interface PayrollListClientProps {
  basePath: "/super-admin/payroll" | "/admin/payroll";
  payrolls: PayrollListRow[];
  dailyEarnings: DailyEarningRow[];
  employees: {
    id: string;
    employeeCode: string;
    fullName: string;
    position: string;
  }[];
}

const STATUS_BADGE: Record<
  PayrollStatus,
  { label: string; variant: "warning" | "info" | "success" | "danger" }
> = {
  draft: { label: "Draft", variant: "warning" },
  reviewed: { label: "Reviewed", variant: "info" },
  published: { label: "Published", variant: "success" },
  revised: { label: "Revised", variant: "danger" },
};

const ENTRY_TYPE_LABEL = {
  daily_incentive: "Insentif Harian",
  daily_bonus: "Bonus Harian",
  extra_earning: "Tambahan",
} as const;

export function PayrollListClient({
  basePath,
  payrolls,
  dailyEarnings,
  employees,
}: PayrollListClientProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [tab, setTab] = React.useState<"payrolls" | "daily">("payrolls");
  const [draftOpen, setDraftOpen] = React.useState(false);
  const [dailyOpen, setDailyOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);

  // Create draft form
  const [periodStart, setPeriodStart] = React.useState("");
  const [periodEnd, setPeriodEnd] = React.useState("");
  const [wageMode, setWageMode] = React.useState<"daily" | "monthly">("daily");
  const [notes, setNotes] = React.useState("");

  // Daily earning form
  const [dEmployeeId, setDEmployeeId] = React.useState(employees[0]?.id ?? "");
  const [dWorkDate, setDWorkDate] = React.useState("");

  const openDraftModal = () => {
    const today = new Date().toISOString().slice(0, 10);
    setPeriodStart((prev) => prev || `${today.slice(0, 7)}-01`);
    setPeriodEnd((prev) => prev || today);
    setDraftOpen(true);
  };

  const openDailyModal = () => {
    const today = new Date().toISOString().slice(0, 10);
    setDWorkDate((prev) => prev || today);
    setDailyOpen(true);
  };
  const [dEntryType, setDEntryType] = React.useState<
    "daily_incentive" | "daily_bonus" | "extra_earning"
  >("daily_incentive");
  const [dTitle, setDTitle] = React.useState("Insentif Harian");
  const [dAmount, setDAmount] = React.useState("");
  const [dWageOverride, setDWageOverride] = React.useState("");
  const [dDesc, setDDesc] = React.useState("");

  const publishedTotal = payrolls
    .filter((p) => p.status === "published")
    .reduce((acc, p) => acc + p.grandTotal, 0);

  const pendingDailyCount = dailyEarnings.filter(
    (d) => d.status === "pending"
  ).length;

  const handleCreateDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const res = await createPayrollDraftAction({
      periodStart,
      periodEnd,
      wageMode,
      notes,
    });
    setSubmitting(false);

    if (!res.success || !res.data) {
      showToast({
        type: "error",
        title: "Gagal Membuat Draft Payroll",
        description: res.message,
      });
      return;
    }

    showToast({ type: "success", title: "Berhasil", description: res.message });
    setDraftOpen(false);
    router.push(`${basePath}/${res.data.payrollId}`);
  };

  const handleSaveDailyEarning = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    const res = await upsertDailyEarningAction({
      employeeId: dEmployeeId,
      workDate: dWorkDate,
      entryType: dEntryType,
      title: dTitle,
      description: dDesc,
      dailyWageOverride: dWageOverride.trim() ? Number(dWageOverride) : null,
      amount: Number(dAmount) || 0,
    });

    setSubmitting(false);
    if (!res.success) {
      showToast({
        type: "error",
        title: "Gagal Menyimpan",
        description: res.message,
      });
      return;
    }

    showToast({ type: "success", title: "Tersimpan", description: res.message });
    setDailyOpen(false);
    setDAmount("");
    setDWageOverride("");
    setDDesc("");
    router.refresh();
  };

  const handleDeleteDaily = async (id: string) => {
    setSubmitting(true);
    const res = await deleteDailyEarningAction(id);
    setSubmitting(false);
    if (!res.success) {
      showToast({ type: "error", title: "Gagal", description: res.message });
      return;
    }
    showToast({ type: "success", title: "Dihapus", description: res.message });
    router.refresh();
  };

  const payrollColumns: TableColumn<PayrollListRow>[] = [
    {
      key: "period",
      header: "Periode Penggajian",
      render: (row) => (
        <div>
          <Link
            href={`${basePath}/${row.id}`}
            className="font-semibold text-text-primary hover:text-primary hover:underline"
          >
            {formatTanggalSingkat(row.periodStart)} –{" "}
            {formatTanggalSingkat(row.periodEnd)}
          </Link>
          <p className="text-xs text-text-secondary">
            {row.totalEmployees} karyawan • Dibuat oleh {row.createdByName}
          </p>
        </div>
      ),
    },
    {
      key: "totals",
      header: "Rincian Total",
      render: (row) => (
        <div className="text-xs space-y-0.5">
          <p>
            Gaji: <strong>{formatRupiah(row.totalBaseSalary)}</strong> •
            Insentif/Tambahan:{" "}
            <strong className="text-success">
              {formatRupiah(row.totalIncentive)}
            </strong>
          </p>
          <p className="text-danger">
            Potongan: -{formatRupiah(row.totalDeductions)}
          </p>
        </div>
      ),
    },
    {
      key: "grand",
      header: "Total Dibayarkan",
      render: (row) => (
        <span className="font-bold text-text-primary">
          {formatRupiah(row.grandTotal)}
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
        <Link
          href={`${basePath}/${row.id}`}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-xs font-medium text-text-primary hover:bg-surface-muted"
        >
          <Eye className="h-3.5 w-3.5" />
          Buka Detail
        </Link>
      ),
    },
  ];

  const dailyColumns: TableColumn<DailyEarningRow>[] = [
    {
      key: "date",
      header: "Tanggal",
      render: (row) => (
        <span className="text-xs text-text-secondary whitespace-nowrap">
          {formatTanggalSingkat(row.workDate)}
        </span>
      ),
    },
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
      key: "type",
      header: "Jenis & Keterangan",
      render: (row) => (
        <div className="space-y-0.5 text-xs">
          <div className="flex items-center gap-1.5">
            <Badge variant="info">{ENTRY_TYPE_LABEL[row.entryType]}</Badge>
            <span className="font-medium text-text-primary">{row.title}</span>
          </div>
          {row.description && (
            <p className="text-text-secondary">{row.description}</p>
          )}
          {row.dailyWageOverride !== null && (
            <p className="text-primary-dark">
              Override Gaji Harian: {formatRupiah(row.dailyWageOverride)}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "amount",
      header: "Nominal",
      render: (row) => (
        <span className="font-semibold text-success">
          {formatRupiah(row.amount)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <Badge variant={row.status === "applied" ? "success" : "warning"}>
          {row.status}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Aksi",
      headerClassName: "text-right",
      className: "text-right",
      render: (row) =>
        row.status === "pending" ? (
          <Button
            variant="ghost"
            size="sm"
            disabled={submitting}
            onClick={() => handleDeleteDaily(row.id)}
            leftIcon={<Trash2 className="h-3.5 w-3.5 text-danger" />}
          >
            Hapus
          </Button>
        ) : (
          <span className="text-xs text-text-secondary">Terkunci</span>
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title="Total Periode Payroll"
          value={payrolls.length}
          subtitle="Riwayat penggajian tercatat"
          icon={<Banknote className="h-5 w-5" />}
          tone="primary"
        />
        <StatCard
          title="Total Payroll Published"
          value={formatRupiah(publishedTotal)}
          subtitle="Akumulasi periode yang telah diterbitkan"
          icon={<Sparkles className="h-5 w-5" />}
          tone="success"
        />
        <StatCard
          title="Insentif / Tambahan Pending"
          value={pendingDailyCount}
          subtitle="Siap masuk ke perhitungan draft berikutnya"
          icon={<CalendarPlus className="h-5 w-5" />}
          tone="warning"
        />
      </section>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Penggajian (Payroll) & Insentif Harian</CardTitle>
            <CardDescription>
              Catat insentif harian bervariasi, bonus, tambahan (bantu packing,
              uang mes), lalu hitung draft payroll bulanan otomatis.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-2 sm:pt-0">
            <Button
              size="sm"
              variant={tab === "payrolls" ? "primary" : "outline"}
              onClick={() => setTab("payrolls")}
            >
              Periode Payroll ({payrolls.length})
            </Button>
            <Button
              size="sm"
              variant={tab === "daily" ? "primary" : "outline"}
              onClick={() => setTab("daily")}
            >
              Insentif & Tambahan Harian ({dailyEarnings.length})
            </Button>
            {tab === "payrolls" ? (
              <Button
                size="sm"
                variant="success"
                onClick={openDraftModal}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                Buat Draft Payroll
              </Button>
            ) : (
              <Button
                size="sm"
                variant="success"
                disabled={employees.length === 0}
                onClick={openDailyModal}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                Input Insentif / Tambahan
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent>
          {tab === "payrolls" ? (
            <Table
              columns={payrollColumns}
              data={payrolls}
              rowKey={(row) => row.id}
              emptyState={
                <EmptyState
                  title="Belum Ada Periode Payroll"
                  description="Klik 'Buat Draft Payroll' untuk menghitung gaji pokok/harian, insentif, bonus, tambahan, dan potongan secara otomatis."
                  icon={<Banknote className="h-6 w-6" />}
                />
              }
              mobileCardRender={(row) => {
                const badge = STATUS_BADGE[row.status];
                return (
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-text-primary">
                          {formatTanggalSingkat(row.periodStart)} –{" "}
                          {formatTanggalSingkat(row.periodEnd)}
                        </p>
                        <p className="text-xs text-text-secondary">
                          {row.totalEmployees} karyawan
                        </p>
                      </div>
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                    </div>
                    <p className="text-base font-bold text-text-primary">
                      {formatRupiah(row.grandTotal)}
                    </p>
                    <Link
                      href={`${basePath}/${row.id}`}
                      className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-surface px-3 text-xs font-medium"
                    >
                      Buka Detail
                    </Link>
                  </div>
                );
              }}
            />
          ) : (
            <Table
              columns={dailyColumns}
              data={dailyEarnings}
              rowKey={(row) => row.id}
              emptyState={
                <EmptyState
                  title="Belum Ada Catatan Insentif / Tambahan"
                  description="Catat insentif harian yang nominalnya berbeda tiap hari, bonus harian, atau tambahan seperti bantu packing dan uang mes."
                  icon={<Sparkles className="h-6 w-6" />}
                />
              }
            />
          )}
        </CardContent>
      </Card>

      {/* Modal Buat Draft Payroll */}
      <Modal
        open={draftOpen}
        onClose={() => !submitting && setDraftOpen(false)}
        title="Buat Draft Payroll Baru"
        description="Sistem akan mengagregasi absensi, pengaturan gaji, insentif harian/tambahan, dan potongan pending pada periode ini."
      >
        <form onSubmit={handleCreateDraft} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <DatePicker
              label="Awal Periode"
              value={periodStart}
              onChange={(e) => setPeriodStart(e.target.value)}
              required
            />
            <DatePicker
              label="Akhir Periode"
              value={periodEnd}
              onChange={(e) => setPeriodEnd(e.target.value)}
              required
            />
          </div>
          <Select
            label="Mode Perhitungan Gaji Dasar"
            value={wageMode}
            onChange={(e) =>
              setWageMode(e.target.value as "daily" | "monthly")
            }
            helperText="Mode Harian: gaji pokok dikalikan hari hadir (seperti sistem Excel). Mode Bulanan: gaji pokok tetap per bulan."
            options={[
              {
                label: "Harian (Gaji Harian × Hari Hadir + Insentif/Bonus)",
                value: "daily",
              },
              {
                label: "Bulanan (Gaji Pokok Tetap + Insentif/Bonus)",
                value: "monthly",
              },
            ]}
          />
          <Textarea
            label="Catatan Periode (Opsional)"
            placeholder="Misal: Periode penggajian September–Oktober 2026..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setDraftOpen(false)}
              disabled={submitting}
            >
              Batal
            </Button>
            <Button type="submit" variant="success" isLoading={submitting}>
              Hitung & Buat Draft
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Input Insentif / Bonus / Tambahan */}
      <Modal
        open={dailyOpen}
        onClose={() => !submitting && setDailyOpen(false)}
        title="Input Insentif, Bonus, atau Tambahan Harian"
        description="Gunakan untuk nominal insentif harian yang berbeda-beda tiap hari atau tambahan seperti bantu packing / uang mes."
      >
        <form onSubmit={handleSaveDailyEarning} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Karyawan"
              value={dEmployeeId}
              onChange={(e) => setDEmployeeId(e.target.value)}
              options={employees.map((e) => ({
                label: `${e.employeeCode} — ${e.fullName}`,
                value: e.id,
              }))}
              required
            />
            <DatePicker
              label="Tanggal Kerja"
              value={dWorkDate}
              onChange={(e) => setDWorkDate(e.target.value)}
              required
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Jenis"
              value={dEntryType}
              onChange={(e) => {
                const val = e.target.value as
                  | "daily_incentive"
                  | "daily_bonus"
                  | "extra_earning";
                setDEntryType(val);
                setDTitle(ENTRY_TYPE_LABEL[val]);
              }}
              options={[
                { label: "Insentif Harian (Override)", value: "daily_incentive" },
                { label: "Bonus Harian", value: "daily_bonus" },
                {
                  label: "Tambahan (Bantu Packing / Uang Mes / Lainnya)",
                  value: "extra_earning",
                },
              ]}
              required
            />
            <Input
              label="Judul / Nama Item"
              value={dTitle}
              onChange={(e) => setDTitle(e.target.value)}
              placeholder="Misal: Insentif Harian / Bantu Packing"
              required
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Nominal Insentif / Tambahan (Rp)"
              type="number"
              min="0"
              step="1"
              value={dAmount}
              onChange={(e) => setDAmount(e.target.value)}
              placeholder="Contoh: 43348"
              required
            />
            {dEntryType === "daily_incentive" && (
              <Input
                label="Override Gaji Harian (Opsional, Rp)"
                type="number"
                min="0"
                step="1000"
                value={dWageOverride}
                onChange={(e) => setDWageOverride(e.target.value)}
                placeholder="Kosongkan jika pakai default"
              />
            )}
          </div>
          <Textarea
            label="Keterangan (Opsional)"
            value={dDesc}
            onChange={(e) => setDDesc(e.target.value)}
            placeholder="Catatan tambahan bila ada..."
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setDailyOpen(false)}
              disabled={submitting}
            >
              Batal
            </Button>
            <Button type="submit" variant="success" isLoading={submitting}>
              Simpan
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
