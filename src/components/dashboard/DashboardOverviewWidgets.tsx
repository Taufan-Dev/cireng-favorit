"use client";

import * as React from "react";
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
import { formatRupiah } from "@/lib/utils/format";
import { CalendarClock, Plus, Search, Sparkles } from "lucide-react";

interface PreviewAttendanceRow {
  id: string;
  employeeCode: string;
  fullName: string;
  position: string;
  checkIn: string;
  checkOut: string;
  status: "present" | "late" | "permission" | "sick" | "absent";
  lateMinutes: number;
}

const PREVIEW_ROWS: PreviewAttendanceRow[] = [
  {
    id: "1",
    employeeCode: "CF-001",
    fullName: "Contoh Karyawan A",
    position: "Produksi",
    checkIn: "07:55 WIB",
    checkOut: "17:02 WIB",
    status: "present",
    lateMinutes: 0,
  },
  {
    id: "2",
    employeeCode: "CF-002",
    fullName: "Contoh Karyawan B",
    position: "Kasir & Penjualan",
    checkIn: "08:15 WIB",
    checkOut: "17:00 WIB",
    status: "late",
    lateMinutes: 15,
  },
  {
    id: "3",
    employeeCode: "CF-003",
    fullName: "Contoh Karyawan C",
    position: "Pengemasan",
    checkIn: "--:--",
    checkOut: "--:--",
    status: "permission",
    lateMinutes: 0,
  },
];

const STATUS_BADGE_MAP: Record<
  PreviewAttendanceRow["status"],
  { label: string; variant: "success" | "warning" | "info" | "danger" | "default" }
> = {
  present: { label: "Hadir", variant: "success" },
  late: { label: "Terlambat", variant: "warning" },
  permission: { label: "Izin", variant: "info" },
  sick: { label: "Sakit", variant: "default" },
  absent: { label: "Tidak Hadir", variant: "danger" },
};

export function AttendancePreviewSection() {
  const { showToast } = useToast();
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [page, setPage] = React.useState(1);
  const [modalOpen, setModalOpen] = React.useState(false);
  const [confirmOpen, setConfirmOpen] = React.useState(false);

  const filtered = React.useMemo(() => {
    return PREVIEW_ROWS.filter((row) => {
      const matchSearch =
        row.fullName.toLowerCase().includes(search.toLowerCase()) ||
        row.employeeCode.toLowerCase().includes(search.toLowerCase());
      const matchStatus =
        statusFilter === "all" || row.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [search, statusFilter]);

  const columns: TableColumn<PreviewAttendanceRow>[] = [
    {
      key: "employeeCode",
      header: "Kode",
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-text-secondary">
          {row.employeeCode}
        </span>
      ),
    },
    {
      key: "fullName",
      header: "Karyawan",
      render: (row) => (
        <div>
          <p className="font-medium text-text-primary">{row.fullName}</p>
          <p className="text-xs text-text-secondary">{row.position}</p>
        </div>
      ),
    },
    {
      key: "checkIn",
      header: "Check-in",
      render: (row) => <span className="text-xs">{row.checkIn}</span>,
    },
    {
      key: "checkOut",
      header: "Check-out",
      render: (row) => <span className="text-xs">{row.checkOut}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (row) => {
        const badge = STATUS_BADGE_MAP[row.status];
        return (
          <Badge variant={badge.variant} dot>
            {badge.label}
            {row.lateMinutes > 0 ? ` (${row.lateMinutes}m)` : ""}
          </Badge>
        );
      },
    },
  ];

  return (
    <>
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Pratinjau Tabel & Komponen UI</CardTitle>
            <CardDescription>
              Data contoh statis (belum terhubung ke Supabase). Di layar mobile,
              tabel otomatis berubah menjadi tampilan kartu.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-2 sm:pt-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                showToast({
                  type: "success",
                  title: "Komponen Toast Aktif",
                  description: "Notifikasi UI berfungsi normal.",
                })
              }
              leftIcon={<Sparkles className="h-3.5 w-3.5" />}
            >
              Uji Toast
            </Button>
            <Button
              size="sm"
              onClick={() => setModalOpen(true)}
              leftIcon={<Plus className="h-3.5 w-3.5" />}
            >
              Uji Modal Form
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input
              placeholder="Cari kode atau nama..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftAddon={<Search className="h-4 w-4" />}
            />
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={[
                { label: "Semua Status", value: "all" },
                { label: "Hadir", value: "present" },
                { label: "Terlambat", value: "late" },
                { label: "Izin", value: "permission" },
              ]}
            />
            <DatePicker defaultValue="2026-12-10" aria-label="Filter tanggal" />
          </div>

          <Table
            columns={columns}
            data={filtered}
            rowKey={(row) => row.id}
            emptyState={
              <EmptyState
                title="Data Tidak Ditemukan"
                description="Tidak ada data contoh yang cocok dengan filter pencarian Anda."
                icon={<CalendarClock className="h-6 w-6" />}
              />
            }
            mobileCardRender={(row) => {
              const badge = STATUS_BADGE_MAP[row.status];
              return (
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-text-primary">
                        {row.fullName}
                      </p>
                      <p className="text-xs text-text-secondary">
                        {row.employeeCode} • {row.position}
                      </p>
                    </div>
                    <Badge variant={badge.variant} dot>
                      {badge.label}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-2 rounded-lg bg-background p-2.5 text-xs">
                    <div>
                      <span className="text-text-secondary block">Check-in</span>
                      <span className="font-medium text-text-primary">
                        {row.checkIn}
                      </span>
                    </div>
                    <div>
                      <span className="text-text-secondary block">
                        Check-out
                      </span>
                      <span className="font-medium text-text-primary">
                        {row.checkOut}
                      </span>
                    </div>
                  </div>
                </div>
              );
            }}
          />

          <Pagination
            currentPage={page}
            totalPages={3}
            totalItems={filtered.length}
            onPageChange={setPage}
          />
        </CardContent>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Contoh Modal Form (Phase 02)"
        description="Demonstrasi komponen Modal, Input, Select, Textarea, dan ConfirmDialog."
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Tutup
            </Button>
            <Button
              onClick={() => {
                setModalOpen(false);
                setConfirmOpen(true);
              }}
            >
              Lanjut Konfirmasi
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="Judul Potongan"
            placeholder="Misal: Kasbon Operasional"
            defaultValue="Kasbon Harian"
            required
          />
          <Select
            label="Kategori"
            defaultValue="loan"
            options={[
              { label: "Kasbon (Loan)", value: "loan" },
              { label: "Keterlambatan (Late)", value: "late" },
              { label: "Ketidakhadiran (Absence)", value: "absence" },
              { label: "Lainnya (Other)", value: "other" },
            ]}
            required
          />
          <Textarea
            label="Keterangan / Alasan"
            placeholder="Wajib menjelaskan alasan potongan..."
            defaultValue={`Contoh nominal ${formatRupiah(50000)} untuk pratinjau UI.`}
            required
          />
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          showToast({
            type: "info",
            title: "Konfirmasi Diterima",
            description: "Penyimpanan ke database akan aktif mulai Phase 03+.",
          });
        }}
        title="Simpan Data Contoh?"
        description="Ini adalah dialog konfirmasi reusable untuk aksi penting pada aplikasi."
        confirmLabel="Ya, Mengerti"
        variant="primary"
      />
    </>
  );
}
