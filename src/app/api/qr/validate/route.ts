import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeApiRole } from "@/lib/auth/guards";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { validateQrAttendanceScan } from "@/lib/qr/validation";

const validateBodySchema = z.object({
  token: z.string().trim().min(10, "Token QR tidak valid"),
  actionType: z.enum(["check_in", "check_out"]).default("check_in"),
  dryRun: z.boolean().optional().default(true),
});

export async function POST(request: NextRequest) {
  const auth = await authorizeApiRole(["super_admin", "admin", "employee"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const rate = checkRateLimit({
    key: `qr_validate:${auth.user.id}:${clientIp}`,
    limit: 20,
    windowMs: 60_000,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Terlalu banyak percobaan validasi QR. Tunggu ${rate.retryAfterSeconds} detik.`,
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

  const parsed = validateBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          Object.values(parsed.error.flatten().fieldErrors).flat()[0] ??
          "Input validasi QR tidak valid.",
      },
      { status: 400 }
    );
  }

  // Keamanan PRD 8.4: employee_id selalu berasal dari akun terautentikasi, bukan body request
  if (!auth.user.employee?.id) {
    return NextResponse.json(
      {
        error:
          "Akun Anda belum terhubung dengan data karyawan. Hubungi Super Admin.",
      },
      { status: 403 }
    );
  }

  const result = await validateQrAttendanceScan({
    token: parsed.data.token,
    employeeId: auth.user.employee.id,
    actionType: parsed.data.actionType,
    consumeNonce: !parsed.data.dryRun,
  });

  if (!result.ok) {
    return NextResponse.json(
      { code: result.code, error: result.message },
      { status: result.status }
    );
  }

  return NextResponse.json({
    valid: true,
    sessionId: result.sessionId,
    sessionName: result.sessionName,
    workDate: result.workDate,
    timeStep: result.timeStep,
    serverTimeIso: result.serverTimeIso,
  });
}
