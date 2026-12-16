import { NextRequest, NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { validateQrAttendanceScan } from "@/lib/qr/validation";
import {
  calculateLateMinutes,
  determineCheckInStatus,
} from "@/lib/attendance/late-calculator";
import { scanAttendanceSchema } from "@/schemas/attendance";

export async function POST(request: NextRequest) {
  const auth = await authorizeApiRole(["super_admin", "admin", "employee"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const rate = checkRateLimit({
    key: `attendance_scan:${auth.user.id}:${clientIp}`,
    limit: 15,
    windowMs: 60_000,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Terlalu banyak percobaan absensi. Coba lagi dalam ${rate.retryAfterSeconds} detik.`,
      },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Payload JSON tidak valid." },
      { status: 400 }
    );
  }

  const parsed = scanAttendanceSchema.safeParse(body);
  if (!parsed.success) {
    const firstError =
      Object.values(parsed.error.flatten().fieldErrors).flat()[0] ??
      "Input absensi QR tidak valid.";
    return NextResponse.json({ error: firstError }, { status: 400 });
  }

  // Keamanan: identitas karyawan selalu berasal dari sesi Supabase Auth
  if (!auth.user.employee?.id) {
    return NextResponse.json(
      {
        error:
          "Akun Anda belum terhubung dengan data karyawan. Hubungi Super Admin.",
      },
      { status: 403 }
    );
  }

  const employeeId = auth.user.employee.id;
  const { token, actionType } = parsed.data;

  const validation = await validateQrAttendanceScan({
    token,
    employeeId,
    actionType,
    consumeNonce: true,
  });

  if (!validation.ok) {
    return NextResponse.json(
      { code: validation.code, error: validation.message },
      { status: validation.status }
    );
  }

  const supabase = await createSupabaseServerClient();
  const serverTimeIso = validation.serverTimeIso;

  if (actionType === "check_in") {
    const lateMinutes = calculateLateMinutes(
      serverTimeIso,
      validation.checkInDeadline
    );
    const status = determineCheckInStatus(lateMinutes);

    const { data: insertedRecord, error: insertError } = await supabase
      .from("attendance_records")
      .insert({
        employee_id: employeeId,
        session_id: validation.sessionId,
        status,
        check_in_at: serverTimeIso,
        late_minutes: lateMinutes,
      })
      .select("id")
      .single();

    if (insertError || !insertedRecord) {
      if (insertError?.code === "23505") {
        return NextResponse.json(
          { error: "Anda sudah melakukan check-in untuk sesi ini." },
          { status: 409 }
        );
      }
      return NextResponse.json(
        {
          error: `Gagal menyimpan absensi check-in: ${
            insertError?.message ?? "Unknown error"
          }`,
        },
        { status: 500 }
      );
    }

    const { error: eventErr } = await supabase
      .from("attendance_events")
      .insert({
        attendance_record_id: insertedRecord.id,
        event_type: "check_in",
        event_time: serverTimeIso,
        source: "qr_scan",
        token_time_step: validation.timeStep,
        created_by: auth.user.id,
      });

    if (eventErr) {
      console.error("[Scan] Gagal mencatat attendance_event check_in:", eventErr.message);
    }

    return NextResponse.json({
      success: true,
      actionType: "check_in",
      sessionName: validation.sessionName,
      workDate: validation.workDate,
      status,
      lateMinutes,
      serverTimeIso,
      message:
        lateMinutes > 0
          ? `Check-in berhasil tercatat (Terlambat ${lateMinutes} menit).`
          : "Check-in berhasil tercatat tepat waktu.",
    });
  }

  // Check-out
  if (!validation.existingRecordId) {
    return NextResponse.json(
      { error: "Record check-in tidak ditemukan." },
      { status: 409 }
    );
  }

  const { error: updateError } = await supabase
    .from("attendance_records")
    .update({ check_out_at: serverTimeIso })
    .eq("id", validation.existingRecordId)
    .is("check_out_at", null);

  if (updateError) {
    return NextResponse.json(
      { error: `Gagal menyimpan absensi check-out: ${updateError.message}` },
      { status: 500 }
    );
  }

  const { error: eventErr } = await supabase
    .from("attendance_events")
    .insert({
      attendance_record_id: validation.existingRecordId,
      event_type: "check_out",
      event_time: serverTimeIso,
      source: "qr_scan",
      token_time_step: validation.timeStep,
      created_by: auth.user.id,
    });

  if (eventErr) {
    console.error("[Scan] Gagal mencatat attendance_event check_out:", eventErr.message);
  }

  return NextResponse.json({
    success: true,
    actionType: "check_out",
    sessionName: validation.sessionName,
    workDate: validation.workDate,
    serverTimeIso,
    message: "Check-out berhasil tercatat. Terima kasih atas kerja keras Anda hari ini!",
  });
}
