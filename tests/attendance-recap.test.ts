import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  calculateLateMinutes,
  computeDateRangeForPeriod,
  determineCheckInStatus,
} from "../src/lib/attendance/late-calculator.ts";
import { correctAttendanceSchema } from "../src/schemas/attendance.ts";

const VALID_UUID = "44444444-4444-4444-8444-444444444444";

describe("Attendance Late Calculation & Recap Ranges", () => {
  it("menghitung 0 menit terlambat jika check-in sebelum atau tepat pada deadline", () => {
    const deadline = "2026-12-15T08:15:00+07:00";
    assert.equal(calculateLateMinutes("2026-12-15T08:00:00+07:00", deadline), 0);
    assert.equal(calculateLateMinutes("2026-12-15T08:15:00+07:00", deadline), 0);
    assert.equal(determineCheckInStatus(0), "present");
  });

  it("menghitung menit keterlambatan bulat penuh dan menandai status late", () => {
    const deadline = "2026-12-15T08:15:00+07:00";
    const mins = calculateLateMinutes("2026-12-15T08:30:45+07:00", deadline);
    assert.equal(mins, 15);
    assert.equal(determineCheckInStatus(mins), "late");
  });

  it("menghitung rentang harian, mingguan (Senin-Minggu), dan bulanan", () => {
    assert.deepEqual(computeDateRangeForPeriod("daily", "2026-12-16"), {
      startDate: "2026-12-16",
      endDate: "2026-12-16",
    });

    // 2026-12-16 adalah Rabu -> Senin=2026-12-14, Minggu=2026-12-20
    assert.deepEqual(computeDateRangeForPeriod("weekly", "2026-12-16"), {
      startDate: "2026-12-14",
      endDate: "2026-12-20",
    });

    assert.deepEqual(computeDateRangeForPeriod("monthly", "2026-12-16"), {
      startDate: "2026-12-01",
      endDate: "2026-12-31",
    });
  });
});

describe("Attendance Correction Validation", () => {
  it("mewajibkan alasan koreksi minimal 5 karakter dan menolak jam check-out sebelum check-in", () => {
    const missingReason = correctAttendanceSchema.safeParse({
      employeeId: VALID_UUID,
      sessionId: VALID_UUID,
      newStatus: "permission",
      lateMinutes: 0,
      reason: "ok",
    });
    assert.equal(missingReason.success, false);

    const badTime = correctAttendanceSchema.safeParse({
      employeeId: VALID_UUID,
      sessionId: VALID_UUID,
      newStatus: "present",
      newCheckInTime: "09:00",
      newCheckOutTime: "08:00",
      lateMinutes: 0,
      reason: "Koreksi jam pulang salah input",
    });
    assert.equal(badTime.success, false);

    const valid = correctAttendanceSchema.safeParse({
      employeeId: VALID_UUID,
      sessionId: VALID_UUID,
      newStatus: "present",
      newCheckInTime: "08:00",
      newCheckOutTime: "17:00",
      lateMinutes: 0,
      reason: "Lupa melakukan scan check-out saat pulang",
    });
    assert.equal(valid.success, true);
  });
});
