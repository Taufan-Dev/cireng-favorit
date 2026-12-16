/**
 * Aturan domain murni untuk pengelolaan sesi absensi:
 * - Konversi tanggal kerja + jam lokal WIB (+07:00) ke TIMESTAMPTZ ISO.
 * - Validasi urutan waktu (start < end, deadline di antara start..end).
 * - State machine transisi status sesi (scheduled -> open -> closed / cancelled).
 */

export type SessionStatus = "scheduled" | "open" | "closed" | "cancelled";

const ALLOWED_TRANSITIONS: Record<SessionStatus, SessionStatus[]> = {
  scheduled: ["open", "cancelled"],
  open: ["closed", "cancelled"],
  closed: [],
  cancelled: [],
};

export function canTransitionSessionStatus(
  from: SessionStatus,
  to: SessionStatus
): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function canEditSession(status: SessionStatus): boolean {
  return status === "scheduled" || status === "open";
}

/**
 * Menggabungkan tanggal YYYY-MM-DD dan jam HH:MM (WIB / Asia/Jakarta +07:00)
 * menjadi string ISO-8601 yang aman disimpan ke kolom TIMESTAMPTZ PostgreSQL.
 */
export function combineJakartaDateTime(
  workDate: string,
  timeHHMM: string
): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(workDate)) {
    throw new Error("Format tanggal kerja tidak valid (harus YYYY-MM-DD).");
  }
  if (!/^\d{2}:\d{2}$/.test(timeHHMM)) {
    throw new Error("Format jam tidak valid (harus HH:MM).");
  }
  const iso = `${workDate}T${timeHHMM}:00+07:00`;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error("Kombinasi tanggal dan jam tidak valid.");
  }
  return iso;
}

export function extractJakartaTimeHHMM(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return "08:00";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const hour = parts.find((p) => p.type === "hour")?.value ?? "08";
  const minute = parts.find((p) => p.type === "minute")?.value ?? "00";
  return `${hour}:${minute}`;
}

export function validateSessionTimeBounds(params: {
  workDate: string;
  startTimeHHMM: string;
  endTimeHHMM: string;
  checkInDeadlineHHMM: string;
}):
  | {
      ok: true;
      startIso: string;
      endIso: string;
      deadlineIso: string;
    }
  | {
      ok: false;
      reason: string;
    } {
  try {
    const startIso = combineJakartaDateTime(
      params.workDate,
      params.startTimeHHMM
    );
    const endIso = combineJakartaDateTime(params.workDate, params.endTimeHHMM);
    const deadlineIso = combineJakartaDateTime(
      params.workDate,
      params.checkInDeadlineHHMM
    );

    const startMs = new Date(startIso).getTime();
    const endMs = new Date(endIso).getTime();
    const deadlineMs = new Date(deadlineIso).getTime();

    if (endMs <= startMs) {
      return {
        ok: false,
        reason: "Jam selesai sesi harus lebih akhir dari jam mulai sesi.",
      };
    }

    if (deadlineMs < startMs || deadlineMs > endMs) {
      return {
        ok: false,
        reason:
          "Batas keterlambatan check-in harus berada di antara jam mulai dan jam selesai sesi.",
      };
    }

    return { ok: true, startIso, endIso, deadlineIso };
  } catch (err) {
    return {
      ok: false,
      reason:
        err instanceof Error ? err.message : "Format waktu sesi tidak valid.",
    };
  }
}
