import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { z } from "zod";
import { authorizeApiRole } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  generateDynamicQrToken,
  getQrConfigFromEnv,
} from "@/lib/qr/token";
import { checkRateLimit } from "@/lib/security/rate-limit";

const querySchema = z.object({
  sessionId: z.string().uuid("Parameter sessionId tidak valid."),
});

export async function GET(request: NextRequest) {
  const auth = await authorizeApiRole(["super_admin", "admin"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const rate = checkRateLimit({
    key: `qr_gen:${auth.user.id}`,
    limit: 60,
    windowMs: 60_000,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Terlalu banyak permintaan QR. Coba lagi dalam ${rate.retryAfterSeconds} detik.`,
      },
      { status: 429 }
    );
  }

  const rawSessionId = request.nextUrl.searchParams.get("sessionId") ?? "";
  const parsed = querySchema.safeParse({ sessionId: rawSessionId });
  if (!parsed.success) {
    return NextResponse.json(
      { error: "sessionId wajib berupa UUID sesi yang valid." },
      { status: 400 }
    );
  }

  let qrConfig;
  try {
    qrConfig = getQrConfigFromEnv();
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "QR_HMAC_SECRET belum dikonfigurasi di server.",
      },
      { status: 500 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data: session, error: sessionErr } = await supabase
    .from("attendance_sessions")
    .select("id, session_name, work_date, check_in_deadline, status")
    .eq("id", parsed.data.sessionId)
    .maybeSingle();

  if (sessionErr || !session) {
    return NextResponse.json(
      { error: "Sesi absensi tidak ditemukan." },
      { status: 404 }
    );
  }

  if (session.status !== "open") {
    return NextResponse.json(
      {
        error: `Sesi "${session.session_name}" sedang berstatus "${session.status}". QR hanya aktif saat sesi Open.`,
      },
      { status: 409 }
    );
  }

  const nowMs = Date.now();
  const generated = generateDynamicQrToken({
    sessionId: session.id,
    secret: qrConfig.secret,
    timestampMs: nowMs,
    stepSeconds: qrConfig.stepSeconds,
  });

  const qrDataUrl = await QRCode.toDataURL(generated.token, {
    errorCorrectionLevel: "M",
    margin: 2,
    width: 320,
    color: {
      dark: "#0F172A",
      light: "#FFFFFF",
    },
  });

  return NextResponse.json(
    {
      token: generated.token,
      qrDataUrl,
      sessionId: session.id,
      sessionName: session.session_name,
      workDate: session.work_date,
      checkInDeadline: session.check_in_deadline,
      timeStep: generated.timeStep,
      stepSeconds: qrConfig.stepSeconds,
      serverTimeIso: new Date(nowMs).toISOString(),
      expiresAtIso: new Date(generated.expiresAtMs).toISOString(),
      remainingMs: Math.max(0, generated.expiresAtMs - nowMs),
    },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    }
  );
}
