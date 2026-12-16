import * as React from "react";
import { cn } from "@/lib/utils/cn";

export interface TableColumn<T> {
  key: string;
  header: string;
  className?: string;
  headerClassName?: string;
  render: (row: T, index: number) => React.ReactNode;
}

export interface TableProps<T> {
  columns: TableColumn<T>[];
  data: T[];
  rowKey: (row: T, index: number) => string;
  emptyState?: React.ReactNode;
  isLoading?: boolean;
  loadingRows?: number;
  mobileCardRender?: (row: T, index: number) => React.ReactNode;
  className?: string;
}

export function Table<T>({
  columns,
  data,
  rowKey,
  emptyState,
  isLoading = false,
  loadingRows = 5,
  mobileCardRender,
  className,
}: TableProps<T>) {
  if (isLoading) {
    return (
      <div className={cn("overflow-hidden rounded-xl border border-border bg-surface", className)}>
        <div className="divide-y divide-border">
          {Array.from({ length: loadingRows }).map((_, idx) => (
            <div key={idx} className="flex items-center gap-4 px-4 py-3.5">
              <div className="h-4 w-1/4 animate-pulse rounded bg-surface-muted" />
              <div className="h-4 w-1/3 animate-pulse rounded bg-surface-muted" />
              <div className="h-4 w-1/5 animate-pulse rounded bg-surface-muted ml-auto" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className={cn("rounded-xl border border-border bg-surface", className)}>
        {emptyState ?? (
          <div className="py-12 text-center text-sm text-text-secondary">
            Belum ada data untuk ditampilkan.
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={cn("w-full", className)}>
      {mobileCardRender && (
        <div className="flex flex-col gap-3 md:hidden">
          {data.map((row, idx) => (
            <div
              key={rowKey(row, idx)}
              className="rounded-xl border border-border bg-surface p-4 shadow-[var(--shadow-card)]"
            >
              {mobileCardRender(row, idx)}
            </div>
          ))}
        </div>
      )}

      <div
        className={cn(
          "overflow-x-auto rounded-xl border border-border bg-surface shadow-[var(--shadow-card)]",
          mobileCardRender ? "hidden md:block" : "block"
        )}
      >
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-border bg-background/80">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={cn(
                    "px-4 py-3 text-xs font-semibold uppercase tracking-wider text-text-secondary whitespace-nowrap",
                    col.headerClassName
                  )}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data.map((row, idx) => (
              <tr
                key={rowKey(row, idx)}
                className="transition-colors hover:bg-background/60"
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={cn(
                      "px-4 py-3.5 text-text-primary align-middle",
                      col.className
                    )}
                  >
                    {col.render(row, idx)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
