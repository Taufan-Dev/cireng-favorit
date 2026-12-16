"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CheckSquare,
  History,
  Info,
  Search,
  Users,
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
import {
  createBulkSalarySettingsAction,
  createIndividualSalarySettingAction,
  type EmployeeSalaryOverviewRow,
  type SalarySettingHistoryRow,
} from "./actions";

interface SalaryManagementClientProps {
  overviews: EmployeeSalaryOverviewRow[];
  histories: SalarySettingHistoryRow[];
}

export function SalaryManagementClient({
  overviews,
  histories,
}: SalaryManagementClientProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = React.useState<"overview" | "history">(
    "overview"
  );
  const [search, setSearch] = React.useState("");
  const [historyEmployeeFilter, setHistoryEmployeeFilter] =
    React.useState("all");

  // Individual modal state
  const [individualTarget, setIndividualTarget] =
    React.useState<EmployeeSalaryOverviewRow | null>(null);
  const [baseSalary, setBaseSalary] = React.useState("1500000");
  const [dailyIncentive, setDailyIncentive] = React.useState("15000");
  const [latePenalty, setLatePenalty] = React.useState("500");
  const [effectiveFrom, setEffectiveFrom] = React.useState("");
  const [effectiveUntil, setEffectiveUntil] = React.useState("");
  const [notes, setNotes] = React.useState("");

  // Bulk modal state
  const [bulkOpen, setBulkOpen] = React.useState(false);
  const [selectedBulkIds, setSelectedBulkIds] = React.useState<string[]>([]);
  const [bulkConfirmOpen, setBulkConfirmOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);

  const activeEmployees = React.useMemo(
    () => overviews.filter((o) => o.employmentStatus === "active"),
    [overviews]
  );

  const configuredCount = React.useMemo(
    () => overviews.filter((o) => o.currentSetting !== null).length,
    [overviews]
  );

  const avgDailyIncentive = React.useMemo(() => {
    const withSettings = overviews.filter((o) => o.currentSetting !== null);
    if (withSettings.length === 0) return 0;
    const sum = withSettings.reduce(
      (acc, o) => acc + (o.currentSetting?.dailyIncentive ?? 0),
      0
    );
    return Math.round(sum / withSettings.length);
  }, [overviews]);

  const filteredOverviews = React.useMemo(() => {
    const q = search.toLowerCase();
    return overviews.filter(
      (o) =>
        o.fullName.toLowerCase().includes(q) ||
        o.employeeCode.toLowerCase().includes(q) ||
        o.position.toLowerCase().includes(q)
    );
  }, [overviews, search]);

  const filteredHistories = React.useMemo(() => {
    const q = search.toLowerCase();
    return histories.filter((h) => {
      const matchEmp =
        historyEmployeeFilter === "all" || h.employeeId === historyEmployeeFilter;
      const matchText =
        h.employeeName.toLowerCase().includes(q) ||
        h.employeeCode.toLowerCase().includes(q) ||
        (h.notes?.toLowerCase().includes(q) ?? false);
      return matchEmp && matchText;
    });
  }, [histories, historyEmployeeFilter, search]);

  const openIndividualModal = (row: EmployeeSalaryOverviewRow) => {
    setIndividualTarget(row);
    setBaseSalary(String(row.currentSetting?.baseSalary ?? 1500000));
    setDailyIncentive(String(row.currentSetting?.dailyIncentive ?? 15000));
    setLatePenalty(String(row.currentSetting?.latePenaltyPerMinute ?? 500));
    setEffectiveFrom(new Date().toISOString().slice(0, 10));
    setEffectiveUntil("");
    setNotes("");
  };

  const openBulkModal = () => {
    setSelectedBulkIds(activeEmployees.map((e) => e.employeeId));
    setBaseSalary("1500000");
    setDailyIncentive("15000");
    setLatePenalty("500");
    setEffectiveFrom(new Date().toISOString().slice(0, 10));
    setEffectiveUntil("");
    setNotes("");
    setBulkOpen(true);
  };

  const toggleBulkEmployee = (id: string) => {
    setSelectedBulkIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSaveIndividual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!individualTarget) return;

    setSubmitting(true);
    const res = await createIndividualSalarySettingAction({
      employeeId: individualTarget.employeeId,
      baseSalary: Number(baseSalary),
      dailyIncentive: Number(dailyIncentive),
      latePenaltyPerMinute: Number(latePenalty),
      effectiveFrom,
      effectiveUntil,
      notes,
    });
    setSubmitting(false);

    if (!res.success) {
      showToast({
        type: "error",
        title: "Gagal Menyimpan Pengaturan",
        description: res.message,
      });
      return;
    }

    showToast({ type: "success", title: "Berhasil", description: res.message });
    setIndividualTarget(null);
    router.refresh();
  };

  const handleConfirmBulk = async () => {
    setSubmitting(true);
    const res = await createBulkSalarySettingsAction({
      employeeIds: selectedBulkIds,
      baseSalary: Number(baseSalary),
      dailyIncentive: Number(dailyIncentive),
      latePenaltyPerMinute: Number(latePenalty),
      effectiveFrom,
      effectiveUntil,
      notes,
    });
    setSubmitting(false);

    if (!res.success) {
      setBulkConfirmOpen(false);
      showToast({
        type: "error",
        title: "Gagal Pengaturan Massal",
        description: res.message,
      });
      return;
    }

    showToast({ type: "success", title: "Berhasil", description: res.message });
    setBulkConfirmOpen(false);
    setBulkOpen(false);
    router.refresh();
  };

  const overviewColumns: TableColumn<EmployeeSalaryOverviewRow>[] = [
    {
      key: "employee",
      header: "Karyawan",
      render: (row) => (
        <div>
          <p className="font-semibold text-text-primary">{row.fullName}</p>
          <p className="text-xs text-text-secondary">
            {row.employeeCode} • {row.position}
          </p>
        </div>
      ),
    },
    {
      key: "baseSalary",
      header: "Gaji Pokok",
      render: (row) =>
        row.currentSetting ? (
          <span className="font-medium text-text-primary">
            {formatRupiah(row.currentSetting.baseSalary)}
          </span>
        ) : (
          <span className="text-xs text-text-secondary">Belum diatur</span>
        ),
    },
    {
      key: "dailyIncentive",
      header: "Insentif Harian",
      render: (row) =>
        row.currentSetting ? (
          <span className="font-semibold text-success">
            {formatRupiah(row.currentSetting.dailyIncentive)}
          </span>
        ) : (
          <span className="text-xs text-text-secondary">—</span>
        ),
    },
    {
      key: "latePenalty",
      header: "Denda / Menit",
      render: (row) =>
        row.currentSetting ? (
          <span className="text-xs text-text-primary">
            {formatRupiah(row.currentSetting.latePenaltyPerMinute)}
          </span>
        ) : (
          <span className="text-xs text-text-secondary">—</span>
        ),
    },
    {
      key: "effectiveFrom",
      header: "Berlaku Sejak",
      render: (row) =>
        row.currentSetting ? (
          <span className="text-xs text-text-secondary">
            {formatTanggalSingkat(row.currentSetting.effectiveFrom)}
            {row.currentSetting.effectiveUntil
              ? ` s.d. ${formatTanggalSingkat(row.currentSetting.effectiveUntil)}`
              : " (Aktif)"}
          </span>
        ) : (
          <Badge variant="warning">Perlu Diatur</Badge>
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
          onClick={() => openIndividualModal(row)}
        >
          Atur Nominal
        </Button>
      ),
    },
  ];

  const historyColumns: TableColumn<SalarySettingHistoryRow>[] = [
    {
      key: "emp",
      header: "Karyawan",
      render: (row) => (
        <div>
          <p className="font-medium text-text-primary">{row.employeeName}</p>
          <p className="text-xs text-text-secondary">{row.employeeCode}</p>
        </div>
      ),
    },
    {
      key: "amounts",
      header: "Komponen Gaji",
      render: (row) => (
        <div className="text-xs space-y-0.5">
          <p>
            Pokok: <strong>{formatRupiah(row.baseSalary)}</strong>
          </p>
          <p>
            Insentif/Hari:{" "}
            <strong className="text-success">
              {formatRupiah(row.dailyIncentive)}
            </strong>{" "}
            • Denda/m: {formatRupiah(row.latePenaltyPerMinute)}
          </p>
        </div>
      ),
    },
    {
      key: "effective",
      header: "Periode Efektif",
      render: (row) => (
        <span className="text-xs text-text-primary">
          {formatTanggalSingkat(row.effectiveFrom)} s.d.{" "}
          {row.effectiveUntil
            ? formatTanggalSingkat(row.effectiveUntil)
            : "Seterusnya"}
        </span>
      ),
    },
    {
      key: "meta",
      header: "Pencatat & Catatan",
      render: (row) => (
        <div className="text-xs">
          <p className="font-medium text-text-primary">{row.createdByName}</p>
          <p className="text-text-secondary truncate max-w-52">
            {row.notes || "Tanpa catatan"}
          </p>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title="Karyawan Aktif"
          value={activeEmployees.length}
          subtitle={`Total terdaftar: ${overviews.length} karyawan`}
          icon={<Users className="h-5 w-5" />}
          tone="primary"
        />
        <StatCard
          title="Sudah Memiliki Pengaturan Gaji"
          value={`${configuredCount} / ${overviews.length}`}
          subtitle="Tersimpan dengan histori tanggal efektif"
          icon={<CheckSquare className="h-5 w-5" />}
          tone="success"
        />
        <StatCard
          title="Rata-rata Insentif Harian"
          value={formatRupiah(avgDailyIncentive)}
          subtitle="Dikelola eksklusif oleh Super Admin"
          icon={<Wallet className="h-5 w-5" />}
          tone="warning"
        />
      </section>

      <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-primary-soft/60 px-4 py-3 text-xs text-primary-dark">
        <Info className="h-4 w-4 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          Setiap perubahan gaji pokok, insentif harian, atau denda keterlambatan
          selalu membuat <strong>baris histori baru</strong> tanpa menimpa data
          lama, serta tidak mengubah payroll yang sudah diterbitkan (
          <code>published</code>).
        </p>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Pengaturan Gaji, Insentif Harian & Denda</CardTitle>
            <CardDescription>
              Terapkan secara individual atau massal dengan tanggal mulai berlaku
              yang tidak bertabrakan.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-2 sm:pt-0">
            <Button
              variant={activeTab === "overview" ? "primary" : "outline"}
              size="sm"
              onClick={() => setActiveTab("overview")}
            >
              Ringkasan per Karyawan
            </Button>
            <Button
              variant={activeTab === "history" ? "primary" : "outline"}
              size="sm"
              onClick={() => setActiveTab("history")}
              leftIcon={<History className="h-3.5 w-3.5" />}
            >
              Histori Perubahan ({histories.length})
            </Button>
            <Button size="sm" variant="success" onClick={openBulkModal}>
              Pengaturan Massal
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              placeholder="Cari kode, nama karyawan, atau catatan..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftAddon={<Search className="h-4 w-4" />}
            />
            {activeTab === "history" && (
              <Select
                value={historyEmployeeFilter}
                onChange={(e) => setHistoryEmployeeFilter(e.target.value)}
                options={[
                  { label: "Semua Karyawan", value: "all" },
                  ...overviews.map((o) => ({
                    label: `${o.employeeCode} — ${o.fullName}`,
                    value: o.employeeId,
                  })),
                ]}
              />
            )}
          </div>

          {activeTab === "overview" ? (
            <Table
              columns={overviewColumns}
              data={filteredOverviews}
              rowKey={(row) => row.employeeId}
              emptyState={
                <EmptyState
                  title="Belum Ada Data Karyawan"
                  description="Tambahkan data karyawan terlebih dahulu di menu Karyawan."
                />
              }
              mobileCardRender={(row) => (
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-semibold text-sm text-text-primary">
                        {row.fullName}
                      </p>
                      <p className="text-xs text-text-secondary">
                        {row.employeeCode} • {row.position}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openIndividualModal(row)}
                    >
                      Atur
                    </Button>
                  </div>
                  {row.currentSetting ? (
                    <div className="grid grid-cols-2 gap-2 rounded-lg bg-background p-2.5 text-xs">
                      <div>
                        <span className="text-text-secondary block">
                          Gaji Pokok
                        </span>
                        <strong>
                          {formatRupiah(row.currentSetting.baseSalary)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-text-secondary block">
                          Insentif/Hari
                        </span>
                        <strong className="text-success">
                          {formatRupiah(row.currentSetting.dailyIncentive)}
                        </strong>
                      </div>
                    </div>
                  ) : (
                    <Badge variant="warning">Belum diatur</Badge>
                  )}
                </div>
              )}
            />
          ) : (
            <Table
              columns={historyColumns}
              data={filteredHistories}
              rowKey={(row) => row.id}
              emptyState={
                <EmptyState
                  title="Belum Ada Histori Gaji"
                  description="Perubahan gaji atau insentif harian akan tercatat kronologis di sini."
                />
              }
            />
          )}
        </CardContent>
      </Card>

      {/* Modal Individual */}
      <Modal
        open={Boolean(individualTarget)}
        onClose={() => !submitting && setIndividualTarget(null)}
        title="Atur Nominal Gaji & Insentif Individual"
        description={
          individualTarget
            ? `${individualTarget.employeeCode} — ${individualTarget.fullName}`
            : undefined
        }
      >
        <form onSubmit={handleSaveIndividual} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input
              label="Gaji Pokok (Rp)"
              type="number"
              min="0"
              step="1000"
              value={baseSalary}
              onChange={(e) => setBaseSalary(e.target.value)}
              required
            />
            <Input
              label="Insentif Harian (Rp)"
              type="number"
              min="0"
              step="500"
              value={dailyIncentive}
              onChange={(e) => setDailyIncentive(e.target.value)}
              required
            />
            <Input
              label="Denda/Menit (Rp)"
              type="number"
              min="0"
              step="100"
              value={latePenalty}
              onChange={(e) => setLatePenalty(e.target.value)}
              required
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <DatePicker
              label="Mulai Berlaku"
              value={effectiveFrom}
              onChange={(e) => setEffectiveFrom(e.target.value)}
              required
            />
            <DatePicker
              label="Berakhir Pada (Opsional)"
              value={effectiveUntil}
              onChange={(e) => setEffectiveUntil(e.target.value)}
              helperText="Kosongkan jika berlaku seterusnya."
            />
          </div>
          <Textarea
            label="Catatan Perubahan (Opsional)"
            placeholder="Misal: Penyesuaian insentif harian Q4..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setIndividualTarget(null)}
              disabled={submitting}
            >
              Batal
            </Button>
            <Button type="submit" isLoading={submitting}>
              Simpan Histori Baru
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Massal */}
      <Modal
        open={bulkOpen}
        onClose={() => !submitting && setBulkOpen(false)}
        title="Pengaturan Gaji & Insentif Massal"
        description="Pilih karyawan target dan tentukan nominal baru beserta tanggal mulai berlaku."
        size="lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (selectedBulkIds.length === 0) {
              showToast({
                type: "warning",
                title: "Pilih Karyawan",
                description: "Pilih minimal 1 karyawan.",
              });
              return;
            }
            setBulkConfirmOpen(true);
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input
              label="Gaji Pokok (Rp)"
              type="number"
              min="0"
              step="1000"
              value={baseSalary}
              onChange={(e) => setBaseSalary(e.target.value)}
              required
            />
            <Input
              label="Insentif Harian (Rp)"
              type="number"
              min="0"
              step="500"
              value={dailyIncentive}
              onChange={(e) => setDailyIncentive(e.target.value)}
              required
            />
            <Input
              label="Denda/Menit (Rp)"
              type="number"
              min="0"
              step="100"
              value={latePenalty}
              onChange={(e) => setLatePenalty(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <DatePicker
              label="Mulai Berlaku"
              value={effectiveFrom}
              onChange={(e) => setEffectiveFrom(e.target.value)}
              required
            />
            <DatePicker
              label="Berakhir Pada (Opsional)"
              value={effectiveUntil}
              onChange={(e) => setEffectiveUntil(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-text-primary">
                Pilih Karyawan ({selectedBulkIds.length} dipilih)
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedBulkIds(activeEmployees.map((e) => e.employeeId))
                  }
                  className="text-xs font-medium text-primary hover:underline cursor-pointer"
                >
                  Pilih Semua Aktif
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedBulkIds([])}
                  className="text-xs text-text-secondary hover:underline cursor-pointer"
                >
                  Kosongkan
                </button>
              </div>
            </div>

            <div className="max-h-44 overflow-y-auto rounded-lg border border-border divide-y divide-border bg-background/40">
              {overviews.map((emp) => {
                const checked = selectedBulkIds.includes(emp.employeeId);
                return (
                  <label
                    key={emp.employeeId}
                    className="flex items-center justify-between px-3 py-2 text-xs cursor-pointer hover:bg-surface-muted/60"
                  >
                    <span className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleBulkEmployee(emp.employeeId)}
                        className="h-4 w-4 rounded border-border text-primary"
                      />
                      <span className="font-medium text-text-primary">
                        {emp.employeeCode} — {emp.fullName}
                      </span>
                    </span>
                    <span className="text-text-secondary">{emp.position}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <Textarea
            label="Catatan Perubahan Massal (Opsional)"
            placeholder="Misal: Kenaikan insentif harian berlaku Desember 2026..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setBulkOpen(false)}
              disabled={submitting}
            >
              Batal
            </Button>
            <Button type="submit" variant="success">
              Terapkan ke {selectedBulkIds.length} Karyawan
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={bulkConfirmOpen}
        onClose={() => !submitting && setBulkConfirmOpen(false)}
        onConfirm={handleConfirmBulk}
        isLoading={submitting}
        variant="primary"
        title="Terapkan Pengaturan Gaji Massal?"
        description={`Nominal baru (Gaji Pokok ${formatRupiah(
          Number(baseSalary) || 0
        )}, Insentif Harian ${formatRupiah(
          Number(dailyIncentive) || 0
        )}) akan dicatat sebagai histori baru untuk ${
          selectedBulkIds.length
        } karyawan mulai ${effectiveFrom}.`}
        confirmLabel="Ya, Terapkan"
      />
    </div>
  );
}
