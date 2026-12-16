"use client";

import * as React from "react";
import { Activity, Clock } from "lucide-react";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
} from "@/components/ui";
import type { DailyAttendanceTrendPoint } from "@/services/dashboard";

export function AttendanceTrendChart({
  data,
}: {
  data: DailyAttendanceTrendPoint[];
}) {
  const hasAnyData = data.some(
    (d) => d.present > 0 || d.late > 0 || d.absentOrLeave > 0
  );

  const maxTotal = Math.max(
    1,
    ...data.map((d) => d.present + d.late + d.absentOrLeave)
  );

  return (
    <Card className="h-full">
      <CardHeader>
        <div>
          <CardTitle>Grafik Kehadiran (7 Hari Terakhir)</CardTitle>
          <CardDescription>
            Distribusi harian hadir tepat waktu, terlambat, dan izin/sakit/alpa
          </CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1 text-text-secondary">
            <span className="h-2.5 w-2.5 rounded-xs bg-success" />
            Hadir
          </span>
          <span className="inline-flex items-center gap-1 text-text-secondary">
            <span className="h-2.5 w-2.5 rounded-xs bg-warning" />
            Terlambat
          </span>
          <span className="inline-flex items-center gap-1 text-text-secondary">
            <span className="h-2.5 w-2.5 rounded-xs bg-slate-300" />
            Izin/Sakit/Alpa
          </span>
        </div>
      </CardHeader>

      <CardContent>
        {!hasAnyData ? (
          <EmptyState
            title="Belum Ada Data Kehadiran"
            description="Grafik akan terisi otomatis begitu ada sesi absensi dan catatan kehadiran karyawan dalam 7 hari terakhir."
            icon={<Activity className="h-6 w-6" />}
            className="py-10"
          />
        ) : (
          <div className="grid grid-cols-7 gap-2 sm:gap-3 items-end h-52 pt-4">
            {data.map((point) => {
              const total =
                point.present + point.late + point.absentOrLeave;
              const presentPct = (point.present / maxTotal) * 100;
              const latePct = (point.late / maxTotal) * 100;
              const otherPct = (point.absentOrLeave / maxTotal) * 100;

              return (
                <div
                  key={point.date}
                  className="group flex h-full flex-col items-center justify-end gap-2"
                  title={`${point.label}: Hadir ${point.present}, Terlambat ${point.late}, Lainnya ${point.absentOrLeave}`}
                >
                  <span className="text-[11px] font-semibold text-text-secondary opacity-80 group-hover:text-text-primary">
                    {total}
                  </span>
                  <div className="flex w-full max-w-9 flex-1 flex-col justify-end rounded-lg bg-surface-muted/70 overflow-hidden p-0.5">
                    <div
                      style={{ height: `${otherPct}%` }}
                      className="w-full bg-slate-300 transition-all rounded-t-xs"
                    />
                    <div
                      style={{ height: `${latePct}%` }}
                      className="w-full bg-warning transition-all"
                    />
                    <div
                      style={{ height: `${presentPct}%` }}
                      className="w-full bg-success transition-all rounded-b-xs"
                    />
                  </div>
                  <span className="text-[11px] text-text-secondary truncate max-w-full">
                    {point.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function LatenessTrendChart({
  data,
}: {
  data: DailyAttendanceTrendPoint[];
}) {
  const hasAnyLate = data.some(
    (d) => d.late > 0 || d.totalLateMinutes > 0
  );
  const maxMinutes = Math.max(1, ...data.map((d) => d.totalLateMinutes));

  return (
    <Card className="h-full">
      <CardHeader>
        <div>
          <CardTitle>Grafik Keterlambatan (7 Hari Terakhir)</CardTitle>
          <CardDescription>
            Akumulasi menit keterlambatan harian seluruh karyawan
          </CardDescription>
        </div>
        <Badge variant="warning">Menit Terlambat</Badge>
      </CardHeader>

      <CardContent>
        {!hasAnyLate ? (
          <EmptyState
            title="Tidak Ada Keterlambatan"
            description="Belum terdapat catatan keterlambatan pada 7 hari terakhir."
            icon={<Clock className="h-6 w-6" />}
            className="py-10"
          />
        ) : (
          <div className="space-y-3">
            {data.map((point) => {
              const widthPct = Math.round(
                (point.totalLateMinutes / maxMinutes) * 100
              );
              return (
                <div key={point.date} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-text-primary">
                      {point.label}
                    </span>
                    <span className="text-text-secondary">
                      {point.late} org •{" "}
                      <strong className="text-text-primary">
                        {point.totalLateMinutes} menit
                      </strong>
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-muted">
                    <div
                      style={{ width: `${widthPct}%` }}
                      className="h-full rounded-full bg-warning transition-all"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
