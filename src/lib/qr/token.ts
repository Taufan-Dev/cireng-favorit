import { createHmac, timingSafeEqual } from "node:crypto";
import { decodeBase45Text, encodeBase45Text } from "./base45.ts";

/**
 * Layanan kriptografi token Dynamic QR (SERVER-ONLY).
 * Format payload sebelum Base45: SESSION_ID|TIME_STEP|HMAC_SIGNATURE
 */

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface QrTokenConfig {
  secret: string;
  stepSeconds: number;
  toleranceSteps: number;
}

export interface ParsedQrToken {
  sessionId: string;
  timeStep: number;
  signature: string;
}

export type QrTokenVerifyResult =
  | {
      ok: true;
      sessionId: string;
      timeStep: number;
      currentTimeStep: number;
    }
  | {
      ok: false;
      code: "MALFORMED" | "INVALID_SIGNATURE" | "EXPIRED" | "MISCONFIGURED";
      reason: string;
    };

export function getQrConfigFromEnv(): QrTokenConfig {
  if (typeof window !== "undefined") {
    throw new Error(
      "PELANGGARAN KEAMANAN: QR_HMAC_SECRET dilarang diakses di client."
    );
  }

  const secret = process.env.QR_HMAC_SECRET ?? "";
  if (secret.trim().length < 16) {
    throw new Error(
      "QR_HMAC_SECRET belum diatur atau terlalu pendek (minimal 16 karakter, disarankan 32+ karakter)."
    );
  }

  const rawStep = Number(process.env.QR_TIME_STEP_SECONDS ?? "5");
  const stepSeconds =
    Number.isFinite(rawStep) && rawStep >= 3 && rawStep <= 60 ? rawStep : 5;

  const rawTolerance = Number(process.env.QR_TOLERANCE_STEPS ?? "1");
  const toleranceSteps =
    Number.isFinite(rawTolerance) && rawTolerance >= 0 && rawTolerance <= 3
      ? Math.floor(rawTolerance)
      : 1;

  return { secret, stepSeconds, toleranceSteps };
}

export function computeTimeStep(
  timestampMs = Date.now(),
  stepSeconds = 5
): number {
  const unixSeconds = Math.floor(timestampMs / 1000);
  return Math.floor(unixSeconds / stepSeconds);
}

export function signQrPayload(
  sessionId: string,
  timeStep: number,
  secret: string
): string {
  const data = `${sessionId}|${timeStep}`;
  return createHmac("sha256", secret).update(data).digest("base64url");
}

export function generateDynamicQrToken(params: {
  sessionId: string;
  secret: string;
  timestampMs?: number;
  stepSeconds?: number;
}): {
  token: string;
  rawPayload: string;
  timeStep: number;
  expiresAtMs: number;
} {
  const { sessionId, secret } = params;
  if (!UUID_REGEX.test(sessionId)) {
    throw new Error("Format SESSION_ID harus berupa UUID valid.");
  }

  const stepSeconds = params.stepSeconds ?? 5;
  const nowMs = params.timestampMs ?? Date.now();
  const timeStep = computeTimeStep(nowMs, stepSeconds);
  const signature = signQrPayload(sessionId, timeStep, secret);
  const rawPayload = `${sessionId}|${timeStep}|${signature}`;
  const token = encodeBase45Text(rawPayload);
  const expiresAtMs = (timeStep + 1) * stepSeconds * 1000;

  return { token, rawPayload, timeStep, expiresAtMs };
}

export function parseBase45QrToken(token: string): ParsedQrToken {
  const raw = decodeBase45Text(token.trim());
  const parts = raw.split("|");
  if (parts.length !== 3) {
    throw new Error("Struktur payload QR tidak valid.");
  }

  const [sessionId, rawStep, signature] = parts;
  if (!UUID_REGEX.test(sessionId)) {
    throw new Error("SESSION_ID di dalam QR tidak valid.");
  }

  if (!/^\d+$/.test(rawStep)) {
    throw new Error("TIME_STEP di dalam QR tidak valid.");
  }

  const timeStep = Number(rawStep);
  if (!Number.isSafeInteger(timeStep) || timeStep < 0) {
    throw new Error("TIME_STEP di luar batas aman.");
  }

  if (!signature || signature.length < 16) {
    throw new Error("Signature QR tidak lengkap.");
  }

  return { sessionId, timeStep, signature };
}

export function verifyDynamicQrTokenSignatureAndWindow(params: {
  token: string;
  secret: string;
  timestampMs?: number;
  stepSeconds?: number;
  toleranceSteps?: number;
}): QrTokenVerifyResult {
  let parsed: ParsedQrToken;
  try {
    parsed = parseBase45QrToken(params.token);
  } catch (err) {
    return {
      ok: false,
      code: "MALFORMED",
      reason:
        err instanceof Error ? err.message : "Format QR Code tidak dikenali.",
    };
  }

  const expectedSig = signQrPayload(
    parsed.sessionId,
    parsed.timeStep,
    params.secret
  );

  const actualBuf = Buffer.from(parsed.signature, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");

  if (
    actualBuf.length !== expectedBuf.length ||
    !timingSafeEqual(actualBuf, expectedBuf)
  ) {
    return {
      ok: false,
      code: "INVALID_SIGNATURE",
      reason: "Signature QR tidak valid atau telah dimodifikasi.",
    };
  }

  const stepSeconds = params.stepSeconds ?? 5;
  const toleranceSteps = params.toleranceSteps ?? 1;
  const currentTimeStep = computeTimeStep(
    params.timestampMs ?? Date.now(),
    stepSeconds
  );

  const diff = Math.abs(currentTimeStep - parsed.timeStep);
  if (diff > toleranceSteps) {
    return {
      ok: false,
      code: "EXPIRED",
      reason:
        "QR Code sudah kedaluwarsa. Silakan pindai ulang QR terbaru yang tampil di layar.",
    };
  }

  return {
    ok: true,
    sessionId: parsed.sessionId,
    timeStep: parsed.timeStep,
    currentTimeStep,
  };
}
