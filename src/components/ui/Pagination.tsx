"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Button } from "./Button";

export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems?: number;
  onPageChange: (page: number) => void;
  className?: string;
}

export function Pagination({
  currentPage,
  totalPages,
  totalItems,
  onPageChange,
  className,
}: PaginationProps) {
  if (totalPages <= 1) return null;

  const pages: number[] = [];
  const start = Math.max(1, currentPage - 2);
  const end = Math.min(totalPages, currentPage + 2);
  for (let p = start; p <= end; p++) {
    pages.push(p);
  }

  return (
    <div
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between",
        className
      )}
    >
      <p className="text-xs text-text-secondary">
        Halaman <span className="font-semibold text-text-primary">{currentPage}</span>{" "}
        dari <span className="font-semibold text-text-primary">{totalPages}</span>
        {typeof totalItems === "number" ? ` (${totalItems} data)` : ""}
      </p>

      <div className="flex items-center gap-1.5">
        <Button
          variant="outline"
          size="sm"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          aria-label="Halaman sebelumnya"
          leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
        >
          Sebelumnya
        </Button>

        <div className="hidden sm:flex items-center gap-1">
          {pages.map((page) => (
            <button
              key={page}
              type="button"
              onClick={() => onPageChange(page)}
              className={cn(
                "h-8 min-w-8 rounded-md px-2 text-xs font-medium transition-colors cursor-pointer",
                page === currentPage
                  ? "bg-primary text-white"
                  : "text-text-secondary hover:bg-surface-muted hover:text-text-primary"
              )}
            >
              {page}
            </button>
          ))}
        </div>

        <Button
          variant="outline"
          size="sm"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          aria-label="Halaman berikutnya"
          rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
        >
          Berikutnya
        </Button>
      </div>
    </div>
  );
}
