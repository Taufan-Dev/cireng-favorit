import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  decodeBase45Bytes,
  decodeBase45Text,
  encodeBase45Bytes,
  encodeBase45Text,
} from "../src/lib/qr/base45.ts";
import {
  computeTimeStep,
  generateDynamicQrToken,
  parseBase45QrToken,
  verifyDynamicQrTokenSignatureAndWindow,
} from "../src/lib/qr/token.ts";
import {
  checkRateLimit,
  resetRateLimitBuckets,
} from "../src/lib/security/rate-limit.ts";

const TEST_SECRET = "super-secret-cireng-favorit-hmac-key-2026";
const OTHER_SECRET = "wrong-secret-cireng-favorit-hmac-key-2026";
const TEST_SESSION_ID = "33333333-3333-4333-8333-333333333333";

describe("Base45 Encoder & Decoder (RFC 9285)", () => {
  it("melakukan round-trip encode dan decode untuk berbagai panjang teks", () => {
    const samples = [
      "A",
      "AB",
      "ABC",
      "Hello!!",
      `${TEST_SESSION_ID}|350000000|abcdef1234567890`,
      "Cireng Favorit ✓",
    ];
    for (const sample of samples) {
      const encoded = encodeBase45Text(sample);
      const decoded = decodeBase45Text(encoded);
      assert.equal(decoded, sample);
    }
  });

  it("menghasilkan hanya karakter alfabet Base45 yang valid", () => {
    const encoded = encodeBase45Bytes(Uint8Array.from([0, 128, 255, 64, 32]));
    assert.match(encoded, /^[0-9A-Z $%*+\-./:]+$/);
    assert.deepEqual(
      decodeBase45Bytes(encoded),
      Uint8Array.from([0, 128, 255, 64, 32])
    );
  });

  it("menolak karakter ilegal, panjang tidak valid, dan blok overflow", () => {
    assert.throws(() => decodeBase45Text(""));
    assert.throws(() => decodeBase45Text("A")); // len % 3 === 1
    assert.throws(() => decodeBase45Text("abc")); // huruf kecil tidak ada di Base45
    assert.throws(() => decodeBase45Text(":::")); // overflow > 65535
  });
});

describe("Dynamic QR HMAC-SHA256 & Time-Step Security", () => {
  it("menghitung TIME_STEP = floor(unixTime / 5)", () => {
    assert.equal(computeTimeStep(0, 5), 0);
    assert.equal(computeTimeStep(4999, 5), 0);
    assert.equal(computeTimeStep(5000, 5), 1);
    assert.equal(computeTimeStep(1700000004000, 5), 340000000);
  });

  it("memvalidasi token sah dalam jendela waktu aktif dan toleransi", () => {
    const t0 = 1700000000_000;
    const { token } = generateDynamicQrToken({
      sessionId: TEST_SESSION_ID,
      secret: TEST_SECRET,
      timestampMs: t0,
      stepSeconds: 5,
    });

    const parsed = parseBase45QrToken(token);
    assert.equal(parsed.sessionId, TEST_SESSION_ID);

    // Tepat di step yang sama
    const sameStep = verifyDynamicQrTokenSignatureAndWindow({
      token,
      secret: TEST_SECRET,
      timestampMs: t0 + 2000,
      stepSeconds: 5,
      toleranceSteps: 1,
    });
    assert.equal(sameStep.ok, true);

    // 1 step berikutnya (dalam toleransi 1)
    const nextStep = verifyDynamicQrTokenSignatureAndWindow({
      token,
      secret: TEST_SECRET,
      timestampMs: t0 + 6000,
      stepSeconds: 5,
      toleranceSteps: 1,
    });
    assert.equal(nextStep.ok, true);
  });

  it("menolak token yang sudah kedaluwarsa (melewati batas toleransi)", () => {
    const t0 = 1700000000_000;
    const { token } = generateDynamicQrToken({
      sessionId: TEST_SESSION_ID,
      secret: TEST_SECRET,
      timestampMs: t0,
      stepSeconds: 5,
    });

    const expired = verifyDynamicQrTokenSignatureAndWindow({
      token,
      secret: TEST_SECRET,
      timestampMs: t0 + 12_000, // +2 step (> toleranceSteps=1)
      stepSeconds: 5,
      toleranceSteps: 1,
    });
    assert.equal(expired.ok, false);
    if (!expired.ok) {
      assert.equal(expired.code, "EXPIRED");
    }
  });

  it("menolak token jika dimodifikasi atau diverifikasi dengan secret salah", () => {
    const t0 = 1700000000_000;
    const { token, rawPayload } = generateDynamicQrToken({
      sessionId: TEST_SESSION_ID,
      secret: TEST_SECRET,
      timestampMs: t0,
    });

    // Secret salah
    const wrongSecret = verifyDynamicQrTokenSignatureAndWindow({
      token,
      secret: OTHER_SECRET,
      timestampMs: t0,
    });
    assert.equal(wrongSecret.ok, false);
    if (!wrongSecret.ok) {
      assert.equal(wrongSecret.code, "INVALID_SIGNATURE");
    }

    // Tamper TIME_STEP di payload
    const [sid, step, sig] = rawPayload.split("|");
    const tampered = encodeBase45Text(`${sid}|${Number(step) + 1}|${sig}`);
    const tamperedResult = verifyDynamicQrTokenSignatureAndWindow({
      token: tampered,
      secret: TEST_SECRET,
      timestampMs: t0,
    });
    assert.equal(tamperedResult.ok, false);
    if (!tamperedResult.ok) {
      assert.equal(tamperedResult.code, "INVALID_SIGNATURE");
    }
  });
});

describe("QR Endpoint Rate Limiter", () => {
  it("mengizinkan hingga batas limit dan memblokir permintaan berlebih sampai window reset", () => {
    resetRateLimitBuckets();
    const baseMs = 1_700_000_000_000;

    for (let i = 0; i < 3; i++) {
      const r = checkRateLimit({
        key: "qr_scan:user-1",
        limit: 3,
        windowMs: 10_000,
        nowMs: baseMs + i * 100,
      });
      assert.equal(r.allowed, true);
    }

    const blocked = checkRateLimit({
      key: "qr_scan:user-1",
      limit: 3,
      windowMs: 10_000,
      nowMs: baseMs + 500,
    });
    assert.equal(blocked.allowed, false);

    // Setelah window berlalu, kuota reset
    const afterReset = checkRateLimit({
      key: "qr_scan:user-1",
      limit: 3,
      windowMs: 10_000,
      nowMs: baseMs + 10_500,
    });
    assert.equal(afterReset.allowed, true);
  });
});
