/**
 * Helper domain murni untuk validasi tanggal efektif salary_settings,
 * kalkulasi nominal presisi (tanpa float drift), dan aturan status potongan.
 */

export interface ExistingSalaryRange {
  id: string;
  effectiveFrom: string;
  effectiveUntil: string | null;
}

export type SalaryDatePlanResult =
  | {
      ok: true;
      closePriorSettingId: string | null;
      closePriorUntil: string | null;
    }
  | {
      ok: false;
      reason: string;
    };

export function subtractOneDay(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d - 1));
  return dt.toISOString().slice(0, 10);
}

export function rangesOverlap(
  aStart: string,
  aEnd: string | null,
  bStart: string,
  bEnd: string | null
): boolean {
  const effectiveAEnd = aEnd ?? "9999-12-31";
  const effectiveBEnd = bEnd ?? "9999-12-31";
  return aStart <= effectiveBEnd && bStart <= effectiveAEnd;
}

/**
 * Merencanakan penyisipan histori gaji baru tanpa menimpa histori lama.
 * - Jika ada pengaturan open-ended (effective_until = null) yang dimulai lebih awal
 *   dari newEffectiveFrom, pengaturan lama ditutup pada H-1 dari newEffectiveFrom.
 * - Jika tetap terjadi tumpang tindih dengan histori lain (termasuk effective_from sama/lebih baru),
 *   kembalikan error yang jelas.
 */
export function planSalarySettingTransition(
  existing: ExistingSalaryRange[],
  newEffectiveFrom: string,
  newEffectiveUntil: string | null
): SalaryDatePlanResult {
  if (newEffectiveUntil && newEffectiveUntil < newEffectiveFrom) {
    return {
      ok: false,
      reason: "Tanggal berakhir efektif tidak boleh lebih awal dari tanggal mulai berlaku.",
    };
  }

  let closePriorSettingId: string | null = null;
  let closePriorUntil: string | null = null;

  for (const item of existing) {
    if (item.effectiveUntil === null && item.effectiveFrom < newEffectiveFrom) {
      if (closePriorSettingId !== null) {
        return {
          ok: false,
          reason:
            "Ditemukan lebih dari satu pengaturan gaji aktif tanpa tanggal berakhir.",
        };
      }
      closePriorSettingId = item.id;
      closePriorUntil = subtractOneDay(newEffectiveFrom);
      continue;
    }

    if (
      rangesOverlap(
        item.effectiveFrom,
        item.effectiveUntil,
        newEffectiveFrom,
        newEffectiveUntil
      )
    ) {
      const untilLabel = item.effectiveUntil ?? "sekarang";
      return {
        ok: false,
        reason: `Tanggal efektif (${newEffectiveFrom} s.d. ${
          newEffectiveUntil ?? "seterusnya"
        }) bertabrakan dengan histori gaji (${item.effectiveFrom} s.d. ${untilLabel}).`,
      };
    }
  }

  return {
    ok: true,
    closePriorSettingId,
    closePriorUntil,
  };
}

/**
 * Menghitung nominal denda keterlambatan dengan presisi 2 desimal (berbasis integer sen)
 * untuk menghindari ketidakakuratan floating-point biner.
 */
export function calculateLatePenaltyAmount(
  lateMinutes: number,
  penaltyPerMinute: number
): number {
  if (!Number.isFinite(lateMinutes) || lateMinutes < 0) {
    throw new Error("Menit keterlambatan tidak boleh negatif.");
  }
  if (!Number.isFinite(penaltyPerMinute) || penaltyPerMinute < 0) {
    throw new Error("Nominal denda per menit tidak boleh negatif.");
  }

  const wholeMinutes = Math.floor(lateMinutes);
  const penaltyCents = Math.round(penaltyPerMinute * 100);
  return (wholeMinutes * penaltyCents) / 100;
}

export function canModifyDeduction(
  status: "pending" | "applied" | "void"
): boolean {
  return status === "pending";
}
