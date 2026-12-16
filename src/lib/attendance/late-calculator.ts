/**
 * Helper domain murni untuk perhitungan keterlambatan absensi
 * dan rentang tanggal rekap harian / mingguan / bulanan (WIB).
 */

export type RecapPeriod = "daily" | "weekly" | "monthly";

export function calculateLateMinutes(
  checkInIso: string,
  deadlineIso: string
): number {
  const checkInMs = new Date(checkInIso).getTime();
  const deadlineMs = new Date(deadlineIso).getTime();

  if (Number.isNaN(checkInMs) || Number.isNaN(deadlineMs)) {
    throw new Error("Timestamp check-in atau batas keterlambatan tidak valid.");
  }

  if (checkInMs <= deadlineMs) {
    return 0;
  }

  return Math.floor((checkInMs - deadlineMs) / 60_000);
}

export function determineCheckInStatus(
  lateMinutes: number
): "present" | "late" {
  return lateMinutes > 0 ? "late" : "present";
}

export function getJakartaTodayDateString(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function computeDateRangeForPeriod(
  period: RecapPeriod,
  referenceDate: string
): { startDate: string; endDate: string } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(referenceDate)) {
    throw new Error("Format tanggal referensi harus YYYY-MM-DD.");
  }

  if (period === "daily") {
    return { startDate: referenceDate, endDate: referenceDate };
  }

  const [year, month, day] = referenceDate.split("-").map(Number);

  if (period === "weekly") {
    const refUtc = new Date(Date.UTC(year, month - 1, day));
    const dayOfWeek = refUtc.getUTCDay(); // 0=Minggu, 1=Senin..6=Sabtu
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(Date.UTC(year, month - 1, day + diffToMonday));
    const sunday = new Date(
      Date.UTC(
        monday.getUTCFullYear(),
        monday.getUTCMonth(),
        monday.getUTCDate() + 6
      )
    );
    return {
      startDate: monday.toISOString().slice(0, 10),
      endDate: sunday.toISOString().slice(0, 10),
    };
  }

  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const mm = String(month).padStart(2, "0");
  return {
    startDate: `${year}-${mm}-01`,
    endDate: `${year}-${mm}-${String(lastDay).padStart(2, "0")}`,
  };
}
