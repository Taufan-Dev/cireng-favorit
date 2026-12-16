import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { AttendanceEventType } from "@/types/database";
import {
  getQrConfigFromEnv,
  verifyDynamicQrTokenSignatureAndWindow,
} from "./token";

export interface ValidateQrScanParams {
  token: string;
  employeeId: string;
  actionType: AttendanceEventType;
  consumeNonce?: boolean;
}

export type ValidateQrScanResult =
  | {
      ok: true;
      sessionId: string;
      sessionName: string;
      workDate: string;
      checkInDeadline: string;
      timeStep: number;
      serverTimeIso: string;
      existingRecordId: string | null;
      existingCheckInAt: string | null;
    }
  | {
      ok: false;
      status: 400 | 401 | 403 | 409 | 410 | 500;
      code: string;
      message: string;
    };

/**
 * Validasi penuh Dynamic QR Code di server:
 * 1. Dekode Base45 & verifikasi HMAC-SHA256 + TIME_STEP.
 * 2. Pastikan sesi absensi ada dan berstatus 'open'.
 * 3. Pastikan karyawan berstatus 'active'.
 * 4. Anti-duplicate (cek attendance_records).
 * 5. Anti-replay (cek & catat ke qr_token_nonces jika consumeNonce = true).
 */
export async function validateQrAttendanceScan(
  params: ValidateQrScanParams
): Promise<ValidateQrScanResult> {
  let config;
  try {
    config = getQrConfigFromEnv();
  } catch (err) {
    return {
      ok: false,
      status: 500,
      code: "QR_MISCONFIGURED",
      message:
        err instanceof Error
          ? err.message
          : "Konfigurasi QR_HMAC_SECRET server belum lengkap.",
    };
  }

  const nowMs = Date.now();
  const serverTimeIso = new Date(nowMs).toISOString();

  const sigCheck = verifyDynamicQrTokenSignatureAndWindow({
    token: params.token,
    secret: config.secret,
    timestampMs: nowMs,
    stepSeconds: config.stepSeconds,
    toleranceSteps: config.toleranceSteps,
  });

  if (!sigCheck.ok) {
    return {
      ok: false,
      status: sigCheck.code === "EXPIRED" ? 410 : 400,
      code: sigCheck.code,
      message: sigCheck.reason,
    };
  }

  const supabase = await createSupabaseServerClient();

  const [sessionRes, employeeRes, existingRecordRes] = await Promise.all([
    supabase
      .from("attendance_sessions")
      .select("id, session_name, work_date, check_in_deadline, status")
      .eq("id", sigCheck.sessionId)
      .maybeSingle(),
    supabase
      .from("employees")
      .select("id, employment_status")
      .eq("id", params.employeeId)
      .maybeSingle(),
    supabase
      .from("attendance_records")
      .select("id, check_in_at, check_out_at")
      .eq("employee_id", params.employeeId)
      .eq("session_id", sigCheck.sessionId)
      .maybeSingle(),
  ]);

  if (sessionRes.error || !sessionRes.data) {
    return {
      ok: false,
      status: 400,
      code: "SESSION_NOT_FOUND",
      message: "Sesi absensi untuk QR Code ini tidak ditemukan.",
    };
  }

  const session = sessionRes.data;
  if (session.status !== "open") {
    return {
      ok: false,
      status: 409,
      code: "SESSION_NOT_OPEN",
      message: `Sesi absensi "${session.session_name}" berstatus "${session.status}", QR tidak aktif.`,
    };
  }

  if (employeeRes.error || !employeeRes.data) {
    return {
      ok: false,
      status: 403,
      code: "EMPLOYEE_NOT_FOUND",
      message: "Data karyawan untuk akun Anda tidak ditemukan.",
    };
  }

  if (employeeRes.data.employment_status !== "active") {
    return {
      ok: false,
      status: 403,
      code: "EMPLOYEE_INACTIVE",
      message: "Status kepegawaian Anda tidak aktif untuk melakukan absensi.",
    };
  }

  const existingRecord = existingRecordRes.data;

  // Anti-duplicate & urutan check-in -> check-out
  if (params.actionType === "check_in") {
    if (existingRecord && existingRecord.check_in_at) {
      return {
        ok: false,
        status: 409,
        code: "DUPLICATE_CHECK_IN",
        message: "Anda sudah melakukan check-in pada sesi ini.",
      };
    }
  } else {
    if (!existingRecord || !existingRecord.check_in_at) {
      return {
        ok: false,
        status: 409,
        code: "CHECK_IN_REQUIRED",
        message: "Anda harus melakukan check-in terlebih dahulu sebelum check-out.",
      };
    }
    if (existingRecord.check_out_at) {
      return {
        ok: false,
        status: 409,
        code: "DUPLICATE_CHECK_OUT",
        message: "Anda sudah melakukan check-out pada sesi ini.",
      };
    }
  }

  // Anti-replay check & consume nonce
  if (params.consumeNonce !== false) {
    const { error: nonceError } = await supabase.from("qr_token_nonces").insert({
      employee_id: params.employeeId,
      session_id: sigCheck.sessionId,
      event_type: params.actionType,
      token_time_step: sigCheck.timeStep,
      consumed_at: serverTimeIso,
    });

    if (nonceError) {
      if (nonceError.code === "23505") {
        return {
          ok: false,
          status: 409,
          code: "REPLAY_DETECTED",
          message:
            "Token QR ini sudah digunakan pada jendela waktu yang sama. Tunggu refresh QR berikutnya.",
        };
      }
      return {
        ok: false,
        status: 500,
        code: "NONCE_ERROR",
        message: `Gagal memverifikasi anti-replay QR: ${nonceError.message}`,
      };
    }
  }

  return {
    ok: true,
    sessionId: session.id,
    sessionName: session.session_name,
    workDate: session.work_date,
    checkInDeadline: session.check_in_deadline,
    timeStep: sigCheck.timeStep,
    serverTimeIso,
    existingRecordId: existingRecord?.id ?? null,
    existingCheckInAt: existingRecord?.check_in_at ?? null,
  };
}
