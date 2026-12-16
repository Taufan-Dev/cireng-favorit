"use client";

import * as React from "react";
import { Eye, Search, ShieldAlert } from "lucide-react";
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
  Pagination,
  Select,
  Table,
  type TableColumn,
} from "@/components/ui";
import { formatTanggalSingkat, formatWaktu } from "@/lib/utils/format";

export interface AuditLogRow {
  id: string;
  actorName: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string | null;
  description: string;
  oldValues: unknown;
  newValues: unknown;
  createdAt: string;
}

const PAGE_SIZE = 15;

export function AuditLogsClient({ rows }: { rows: AuditLogRow[] }) {
  const [search, setSearch] = React.useState("");
  const [entityFilter, setEntityFilter] = React.useState("all");
  const [page, setPage] = React.useState(1);
  const [selected, setSelected] = React.useState<AuditLogRow | null>(null);

  const entityTypes = React.useMemo(
    () => Array.from(new Set(rows.map((r) => r.entityType))).sort(),
    [rows]
  );

  const filtered = React.useMemo(() => {
    const q = search.toLowerCase();
    return rows.filter((r) => {
      const matchEntity =
        entityFilter === "all" || r.entityType === entityFilter;
      const matchText =
        !q ||
        r.action.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.actorName.toLowerCase().includes(q) ||
        r.entityType.toLowerCase().includes(q);
      return matchEntity && matchText;
    });
  }, [rows, search, entityFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = React.useMemo(() => {
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page, totalPages]);

  const columns: TableColumn<AuditLogRow>[] = [
    {
      key: "time",
      header: "Waktu",
      render: (row) => (
        <div className="text-xs whitespace-nowrap">
          <p className="font-medium text-text-primary">
            {formatTanggalSingkat(row.createdAt)}
          </p>
          <p className="text-text-secondary">{formatWaktu(row.createdAt)}</p>
        </div>
      ),
    },
    {
      key: "actor",
      header: "Aktor",
      render: (row) => (
        <div className="text-xs">
          <p className="font-semibold text-text-primary">{row.actorName}</p>
          <p className="text-text-secondary">{row.actorEmail}</p>
        </div>
      ),
    },
    {
      key: "action",
      header: "Aksi & Entitas",
      render: (row) => (
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Badge variant="primary">{row.action}</Badge>
            <Badge variant="outline">{row.entityType}</Badge>
          </div>
          <p className="text-xs text-text-secondary max-w-md">
            {row.description}
          </p>
        </div>
      ),
    },
    {
      key: "detail",
      header: "Payload",
      headerClassName: "text-right",
      className: "text-right",
      render: (row) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => setSelected(row)}
          leftIcon={<Eye className="h-3.5 w-3.5" />}
        >
          Detail
        </Button>
      ),
    },
  ];

  return (
    <>
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Audit Log Sistem (Append-Only)</CardTitle>
            <CardDescription>
              Jejak aktivitas sensitif yang tidak dapat diubah atau dihapus oleh
              Admin maupun Employee.
            </CardDescription>
          </div>
          <Badge variant="outline">{rows.length} log terbaru</Badge>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              placeholder="Cari aksi, deskripsi, atau aktor..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              leftAddon={<Search className="h-4 w-4" />}
            />
            <Select
              value={entityFilter}
              onChange={(e) => {
                setEntityFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { label: "Semua Entitas", value: "all" },
                ...entityTypes.map((t) => ({ label: t, value: t })),
              ]}
            />
          </div>

          <Table
            columns={columns}
            data={paginated}
            rowKey={(row) => row.id}
            emptyState={
              <EmptyState
                title="Belum Ada Catatan Audit"
                description="Seluruh perubahan sensitif akan tercatat otomatis di sini."
                icon={<ShieldAlert className="h-6 w-6" />}
              />
            }
          />

          <Pagination
            currentPage={Math.min(page, totalPages)}
            totalPages={totalPages}
            totalItems={filtered.length}
            onPageChange={setPage}
          />
        </CardContent>
      </Card>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={`Detail Audit: ${selected?.action ?? ""}`}
        description={selected?.description}
        size="lg"
      >
        {selected && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <p className="font-semibold text-text-secondary uppercase">
                  Old Values
                </p>
                <pre className="max-h-60 overflow-auto rounded-lg border border-border bg-background p-3 font-mono text-[11px]">
                  {selected.oldValues
                    ? JSON.stringify(selected.oldValues, null, 2)
                    : "null"}
                </pre>
              </div>
              <div className="space-y-1">
                <p className="font-semibold text-text-secondary uppercase">
                  New Values
                </p>
                <pre className="max-h-60 overflow-auto rounded-lg border border-border bg-background p-3 font-mono text-[11px]">
                  {selected.newValues
                    ? JSON.stringify(selected.newValues, null, 2)
                    : "null"}
                </pre>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
