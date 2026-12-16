import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  canEditSession,
  canTransitionSessionStatus,
  combineJakartaDateTime,
  extractJakartaTimeHHMM,
  validateSessionTimeBounds,
} from "../src/lib/attendance/session-rules.ts";
import {
  createSessionSchema,
  transitionSessionSchema,
  upsertEmployeeScheduleSchema,
} from "../src/schemas/sessions.ts";

const VALID_UUID = "22222222-2222-4222-8222-222222222222";

describe("Attendance Session Time Validation", () => {
  it("menggabungkan tanggal dan jam WIB ke format ISO +07:00 serta mengekstrak kembali", () => {
    const iso = combineJakartaDateTime("2026-12-15", "08:15");
    assert.equal(iso, "2026-12-15T08:15:00+07:00");
    assert.equal(extractJakartaTimeHHMM(iso), "08:15");
  });

  it("menerima rentang waktu sesi dan batas keterlambatan yang valid", () => {
    const res = validateSessionTimeBounds({
      workDate: "2026-12-15",
      startTimeHHMM: "08:00",
      endTimeHHMM: "17:00",
      checkInDeadlineHHMM: "08:15",
    });
    assert.equal(res.ok, true);
  });

  it("menolak sesi jika jam selesai lebih awal atau sama dengan jam mulai", () => {
    const res = validateSessionTimeBounds({
      workDate: "2026-12-15",
      startTimeHHMM: "08:00",
      endTimeHHMM: "08:00",
      checkInDeadlineHHMM: "08:00",
    });
    assert.equal(res.ok, false);
  });

  it("menolak sesi jika batas keterlambatan berada di luar jam mulai dan selesai", () => {
    const beforeStart = validateSessionTimeBounds({
      workDate: "2026-12-15",
      startTimeHHMM: "08:00",
      endTimeHHMM: "17:00",
      checkInDeadlineHHMM: "07:45",
    });
    assert.equal(beforeStart.ok, false);

    const afterEnd = validateSessionTimeBounds({
      workDate: "2026-12-15",
      startTimeHHMM: "08:00",
      endTimeHHMM: "17:00",
      checkInDeadlineHHMM: "17:30",
    });
    assert.equal(afterEnd.ok, false);
  });
});

describe("Attendance Session Status State Machine", () => {
  it("mengizinkan transisi status yang sah dan menolak transisi ilegal", () => {
    assert.equal(canTransitionSessionStatus("scheduled", "open"), true);
    assert.equal(canTransitionSessionStatus("scheduled", "cancelled"), true);
    assert.equal(canTransitionSessionStatus("scheduled", "closed"), false);

    assert.equal(canTransitionSessionStatus("open", "closed"), true);
    assert.equal(canTransitionSessionStatus("open", "cancelled"), true);

    assert.equal(canTransitionSessionStatus("closed", "open"), false);
    assert.equal(canTransitionSessionStatus("cancelled", "open"), false);
  });

  it("hanya mengizinkan edit jadwal untuk sesi scheduled dan open", () => {
    assert.equal(canEditSession("scheduled"), true);
    assert.equal(canEditSession("open"), true);
    assert.equal(canEditSession("closed"), false);
    assert.equal(canEditSession("cancelled"), false);
  });
});

describe("Attendance Session & Schedule Zod Schemas", () => {
  it("memvalidasi pembuatan sesi dan mewajibkan alasan saat pembatalan", () => {
    const validCreate = createSessionSchema.safeParse({
      sessionName: "Shift Pagi Produksi",
      workDate: "2026-12-15",
      startTime: "08:00",
      endTime: "17:00",
      checkInDeadline: "08:15",
    });
    assert.equal(validCreate.success, true);

    const cancelWithoutReason = transitionSessionSchema.safeParse({
      id: VALID_UUID,
      targetStatus: "cancelled",
      reason: "",
    });
    assert.equal(cancelWithoutReason.success, false);

    const cancelWithReason = transitionSessionSchema.safeParse({
      id: VALID_UUID,
      targetStatus: "cancelled",
      reason: "Libur operasional produksi",
    });
    assert.equal(cancelWithReason.success, true);
  });

  it("memvalidasi jadwal kerja per karyawan", () => {
    const validSched = upsertEmployeeScheduleSchema.safeParse({
      employeeId: VALID_UUID,
      dayOfWeek: 1,
      shiftStart: "07:30",
      shiftEnd: "16:30",
      graceMinutes: 10,
      isActive: true,
    });
    assert.equal(validSched.success, true);

    const invalidTime = upsertEmployeeScheduleSchema.safeParse({
      employeeId: VALID_UUID,
      dayOfWeek: 1,
      shiftStart: "17:00",
      shiftEnd: "08:00",
      graceMinutes: 10,
      isActive: true,
    });
    assert.equal(invalidTime.success, false);
  });
});
