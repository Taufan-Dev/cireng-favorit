/**
 * Mesin kalkulasi payroll murni (tanpa I/O database) berbasis integer sen
 * untuk menjamin akurasi keuangan dan kompatibilitas model harian UMKM
 * (gaji harian + insentif harian bervariasi + bonus + tambahan - potongan)
 * maupun gaji pokok bulanan.
 */

export type WageMode = "daily" | "monthly";

export interface PayrollSalaryInput {
  baseSalary: number;
  dailyIncentive: number;
  latePenaltyPerMinute: number;
  effectiveFrom: string;
  effectiveUntil: string | null;
}

export interface PayrollAttendanceInput {
  workDate: string;
  sessionName: string;
  status: "present" | "late" | "absent" | "permission" | "sick";
  lateMinutes: number;
  notes: string | null;
}

export interface PayrollDailyEarningInput {
  id: string;
  workDate: string;
  entryType: "daily_incentive" | "daily_bonus" | "extra_earning";
  title: string;
  description: string | null;
  dailyWageOverride: number | null;
  amount: number;
}

export interface PayrollDeductionInput {
  id: string;
  deductionType: "late" | "absence" | "loan" | "other";
  title: string;
  description: string;
  amount: number;
  deductionDate: string;
}

export interface DailyCalculationRow {
  workDate: string;
  status: "present" | "late" | "absent" | "permission" | "sick" | "off";
  notes: string | null;
  dailyWage: number;
  incentive: number;
  bonus: number;
  lateMinutes: number;
  dayTotal: number;
}

export interface ComputedPayrollItem {
  deductionEntryId: string | null;
  itemType: "earning" | "deduction";
  category: string;
  title: string;
  description: string;
  quantity: number;
  unitAmount: number;
  amount: number;
}

export interface ComputedEmployeePayroll {
  employeeId: string;
  baseSalarySnapshot: number;
  dailyIncentiveSnapshot: number;
  eligibleDays: number;
  totalLateMinutes: number;
  totalBaseSalary: number;
  totalIncentive: number; // mencakup insentif harian + bonus harian + tambahan
  totalDeductions: number;
  netSalary: number;
  items: ComputedPayrollItem[];
  dailyRows: DailyCalculationRow[];
  consumedDailyEarningIds: string[];
  consumedDeductionIds: string[];
}

function toCents(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.round(amount * 100);
}

function fromCents(cents: number): number {
  return Math.round(cents) / 100;
}

export function enumerateDatesInclusive(
  startDate: string,
  endDate: string
): string[] {
  const [sy, sm, sd] = startDate.split("-").map(Number);
  const [ey, em, ed] = endDate.split("-").map(Number);
  const startMs = Date.UTC(sy, sm - 1, sd);
  const endMs = Date.UTC(ey, em - 1, ed);
  const dates: string[] = [];

  for (let ms = startMs; ms <= endMs; ms += 86_400_000) {
    dates.push(new Date(ms).toISOString().slice(0, 10));
  }
  return dates;
}

export function pickSalarySettingForDate(
  settings: PayrollSalaryInput[],
  targetDate: string
): PayrollSalaryInput | null {
  const matching = settings
    .filter(
      (s) =>
        s.effectiveFrom <= targetDate &&
        (s.effectiveUntil === null || s.effectiveUntil >= targetDate)
    )
    .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));

  if (matching.length > 0) return matching[0];

  // Fallback ke pengaturan terbaru sebelum atau pada targetDate jika belum ada yang exact
  const fallback = settings
    .filter((s) => s.effectiveFrom <= targetDate)
    .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));
  return fallback[0] ?? settings[0] ?? null;
}

export function computeEmployeePayroll(params: {
  employeeId: string;
  periodStart: string;
  periodEnd: string;
  wageMode: WageMode;
  salarySettings: PayrollSalaryInput[];
  attendances: PayrollAttendanceInput[];
  dailyEarnings: PayrollDailyEarningInput[];
  deductions: PayrollDeductionInput[];
}): ComputedEmployeePayroll {
  const {
    employeeId,
    periodStart,
    periodEnd,
    wageMode,
    salarySettings,
    attendances,
    dailyEarnings,
    deductions,
  } = params;

  const dates = enumerateDatesInclusive(periodStart, periodEnd);
  const attendanceByDate = new Map<string, PayrollAttendanceInput>();
  for (const att of attendances) {
    attendanceByDate.set(att.workDate, att);
  }

  const latestSetting = pickSalarySettingForDate(salarySettings, periodEnd);
  const baseSalarySnapshot = latestSetting?.baseSalary ?? 0;
  const dailyIncentiveSnapshot = latestSetting?.dailyIncentive ?? 0;

  let eligibleDays = 0;
  let totalLateMinutes = 0;
  let totalDailyWageCents = 0;
  let totalDailyIncentiveCents = 0;
  let totalDailyBonusCents = 0;
  let totalAutoLatePenaltyCents = 0;

  const dailyRows: DailyCalculationRow[] = [];
  const consumedDailyEarningIds: string[] = [];

  for (const workDate of dates) {
    const att = attendanceByDate.get(workDate);
    const dayEarnings = dailyEarnings.filter((d) => d.workDate === workDate);
    const settingForDay = pickSalarySettingForDate(salarySettings, workDate);

    if (!att) {
      dailyRows.push({
        workDate,
        status: "off",
        notes: null,
        dailyWage: 0,
        incentive: 0,
        bonus: 0,
        lateMinutes: 0,
        dayTotal: 0,
      });
      continue;
    }

    // Sakit, izin, atau alpa TIDAK digaji dan tetap menyimpan keterangan
    if (
      att.status === "sick" ||
      att.status === "permission" ||
      att.status === "absent"
    ) {
      dailyRows.push({
        workDate,
        status: att.status,
        notes: att.notes,
        dailyWage: 0,
        incentive: 0,
        bonus: 0,
        lateMinutes: 0,
        dayTotal: 0,
      });
      continue;
    }

    // Hadir ('present') atau Terlambat ('late') berhak atas gaji harian + insentif + bonus
    eligibleDays += 1;
    totalLateMinutes += att.lateMinutes;

    const incentiveEntry = dayEarnings.find(
      (e) => e.entryType === "daily_incentive"
    );
    const bonusEntries = dayEarnings.filter(
      (e) => e.entryType === "daily_bonus"
    );

    for (const e of dayEarnings) {
      if (e.entryType !== "extra_earning") {
        consumedDailyEarningIds.push(e.id);
      }
    }

    const defaultDayWage =
      wageMode === "daily" ? settingForDay?.baseSalary ?? 0 : 0;
    const dayWageCents = toCents(
      incentiveEntry?.dailyWageOverride ?? defaultDayWage
    );

    const dayIncentiveCents = toCents(
      incentiveEntry ? incentiveEntry.amount : settingForDay?.dailyIncentive ?? 0
    );

    const dayBonusCents = bonusEntries.reduce(
      (acc, b) => acc + toCents(b.amount),
      0
    );

    if (att.status === "late" && att.lateMinutes > 0) {
      const rateCents = toCents(settingForDay?.latePenaltyPerMinute ?? 0);
      totalAutoLatePenaltyCents += att.lateMinutes * rateCents;
    }

    totalDailyWageCents += dayWageCents;
    totalDailyIncentiveCents += dayIncentiveCents;
    totalDailyBonusCents += dayBonusCents;

    dailyRows.push({
      workDate,
      status: att.status,
      notes: att.notes,
      dailyWage: fromCents(dayWageCents),
      incentive: fromCents(dayIncentiveCents),
      bonus: fromCents(dayBonusCents),
      lateMinutes: att.lateMinutes,
      dayTotal: fromCents(dayWageCents + dayIncentiveCents + dayBonusCents),
    });
  }

  // Tambahan penghasilan (mis. bantu packing, uang mes)
  const extraEarnings = dailyEarnings.filter(
    (e) => e.entryType === "extra_earning"
  );
  let totalExtraEarningsCents = 0;
  for (const extra of extraEarnings) {
    totalExtraEarningsCents += toCents(extra.amount);
    consumedDailyEarningIds.push(extra.id);
  }

  const totalBaseSalaryCents =
    wageMode === "monthly" ? toCents(baseSalarySnapshot) : totalDailyWageCents;

  const totalIncentiveCents =
    totalDailyIncentiveCents + totalDailyBonusCents + totalExtraEarningsCents;

  const items: ComputedPayrollItem[] = [];

  if (totalBaseSalaryCents > 0) {
    items.push({
      deductionEntryId: null,
      itemType: "earning",
      category: "base_salary",
      title: wageMode === "daily" ? "Total Gaji Harian" : "Gaji Pokok Bulanan",
      description:
        wageMode === "daily"
          ? `Akumulasi gaji harian untuk ${eligibleDays} hari masuk kerja`
          : `Gaji pokok periode ${periodStart} s.d. ${periodEnd}`,
      quantity: wageMode === "daily" ? eligibleDays : 1,
      unitAmount:
        wageMode === "daily" && eligibleDays > 0
          ? fromCents(Math.round(totalBaseSalaryCents / eligibleDays))
          : fromCents(totalBaseSalaryCents),
      amount: fromCents(totalBaseSalaryCents),
    });
  }

  if (totalDailyIncentiveCents > 0) {
    items.push({
      deductionEntryId: null,
      itemType: "earning",
      category: "daily_incentive",
      title: "Total Insentif Harian",
      description: `Akumulasi insentif harian untuk ${eligibleDays} hari hadir`,
      quantity: eligibleDays,
      unitAmount:
        eligibleDays > 0
          ? fromCents(Math.round(totalDailyIncentiveCents / eligibleDays))
          : 0,
      amount: fromCents(totalDailyIncentiveCents),
    });
  }

  if (totalDailyBonusCents > 0) {
    items.push({
      deductionEntryId: null,
      itemType: "earning",
      category: "daily_bonus",
      title: "Total Bonus Harian",
      description: "Akumulasi bonus harian selama periode berjalan",
      quantity: 1,
      unitAmount: fromCents(totalDailyBonusCents),
      amount: fromCents(totalDailyBonusCents),
    });
  }

  for (const extra of extraEarnings) {
    items.push({
      deductionEntryId: null,
      itemType: "earning",
      category: "extra_earning",
      title: extra.title,
      description: extra.description || `Tambahan pada ${extra.workDate}`,
      quantity: 1,
      unitAmount: extra.amount,
      amount: extra.amount,
    });
  }

  let totalDeductionsCents = 0;
  const consumedDeductionIds: string[] = [];

  if (totalAutoLatePenaltyCents > 0) {
    totalDeductionsCents += totalAutoLatePenaltyCents;
    items.push({
      deductionEntryId: null,
      itemType: "deduction",
      category: "late_auto",
      title: "Denda Keterlambatan Otomatis",
      description: `Akumulasi keterlambatan ${totalLateMinutes} menit selama periode ${periodStart} s.d. ${periodEnd}`,
      quantity: totalLateMinutes,
      unitAmount: latestSetting?.latePenaltyPerMinute ?? 0,
      amount: fromCents(totalAutoLatePenaltyCents),
    });
  }

  for (const ded of deductions) {
    const dedCents = toCents(ded.amount);
    totalDeductionsCents += dedCents;
    consumedDeductionIds.push(ded.id);
    items.push({
      deductionEntryId: ded.id,
      itemType: "deduction",
      category: ded.deductionType,
      title: ded.title,
      description: ded.description,
      quantity: 1,
      unitAmount: ded.amount,
      amount: ded.amount,
    });
  }

  const netSalaryCents =
    totalBaseSalaryCents + totalIncentiveCents - totalDeductionsCents;

  return {
    employeeId,
    baseSalarySnapshot,
    dailyIncentiveSnapshot,
    eligibleDays,
    totalLateMinutes,
    totalBaseSalary: fromCents(totalBaseSalaryCents),
    totalIncentive: fromCents(totalIncentiveCents),
    totalDeductions: fromCents(totalDeductionsCents),
    netSalary: fromCents(netSalaryCents),
    items,
    dailyRows,
    consumedDailyEarningIds: Array.from(new Set(consumedDailyEarningIds)),
    consumedDeductionIds: Array.from(new Set(consumedDeductionIds)),
  };
}
