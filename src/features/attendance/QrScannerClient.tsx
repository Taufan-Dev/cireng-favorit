"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Camera,
  CameraOff,
  CheckCircle2,
  LogIn,
  LogOut,
  ScanLine,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  useToast,
} from "@/components/ui";
import { formatTanggalSingkat, formatWaktu } from "@/lib/utils/format";

export interface ActiveSessionStatus {
  id: string;
  sessionName: string;
  workDate: string;
  checkInDeadline: string;
  hasCheckedIn: boolean;
  hasCheckedOut: boolean;
  checkInAt: string | null;
  checkOutAt: string | null;
  status: string | null;
  lateMinutes: number;
}

interface ScanFeedback {
  ok: boolean;
  message: string;
  serverTimeIso?: string;
  sessionName?: string;
  lateMinutes?: number;
  actionType?: "check_in" | "check_out";
}

export function QrScannerClient({
  hasEmployeeLink,
  employeeCode,
  openSessions,
}: {
  hasEmployeeLink: boolean;
  employeeCode: string | null;
  openSessions: ActiveSessionStatus[];
}) {
  const router = useRouter();
  const { showToast } = useToast();

  const initialAction = React.useMemo(() => {
    const needsCheckout = openSessions.some(
      (s) => s.hasCheckedIn && !s.hasCheckedOut
    );
    return needsCheckout ? "check_out" : "check_in";
  }, [openSessions]);

  const [actionType, setActionType] = React.useState<"check_in" | "check_out">(
    initialAction
  );
  const [cameraActive, setCameraActive] = React.useState(false);
  const [cameraError, setCameraError] = React.useState<string | null>(null);
  const [manualToken, setManualToken] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [feedback, setFeedback] = React.useState<ScanFeedback | null>(null);

  const scannerRef = React.useRef<{
    stop: () => Promise<void>;
    clear: () => void;
  } | null>(null);
  const submittingRef = React.useRef(false);
  const actionTypeRef = React.useRef(actionType);

  React.useEffect(() => {
    actionTypeRef.current = actionType;
  }, [actionType]);

  const stopCamera = React.useCallback(async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
      } catch {
        // Abaikan jika kamera sudah berhenti
      }
      try {
        scannerRef.current.clear();
      } catch {
        // Abaikan error clear DOM
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  }, []);

  React.useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, [stopCamera]);

  const submitScannedToken = React.useCallback(
    async (rawToken: string) => {
      if (submittingRef.current) return;
      const trimmed = rawToken.trim();
      if (!trimmed) return;

      submittingRef.current = true;
      setSubmitting(true);

      try {
        const res = await fetch("/api/attendance/scan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token: trimmed,
            actionType: actionTypeRef.current,
          }),
        });

        const body = await res.json();
        if (!res.ok) {
          const msg = body.error ?? "Validasi QR Code gagal.";
          setFeedback({ ok: false, message: msg });
          showToast({ type: "error", title: "Absensi Gagal", description: msg });
          return;
        }

        setFeedback({
          ok: true,
          message: body.message,
          serverTimeIso: body.serverTimeIso,
          sessionName: body.sessionName,
          lateMinutes: body.lateMinutes,
          actionType: body.actionType,
        });
        showToast({
          type: "success",
          title:
            body.actionType === "check_in"
              ? "Check-in Berhasil"
              : "Check-out Berhasil",
          description: body.message,
        });
        setManualToken("");
        await stopCamera();
        router.refresh();
      } catch {
        setFeedback({
          ok: false,
          message: "Gagal menghubungi server absensi. Periksa koneksi internet Anda.",
        });
      } finally {
        setSubmitting(false);
        setTimeout(() => {
          submittingRef.current = false;
        }, 1200);
      }
    },
    [router, showToast, stopCamera]
  );

  const startCamera = async () => {
    setCameraError(null);
    setFeedback(null);

    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const scanner = new Html5Qrcode("qr-reader-region");
      scannerRef.current = scanner;

      await scanner.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: { width: 240, height: 240 },
        },
        (decodedText) => {
          void submitScannedToken(decodedText);
        },
        () => {
          // Abaikan frame tanpa QR terdeteksi
        }
      );

      setCameraActive(true);
    } catch (err) {
      await stopCamera();
      const message =
        err instanceof Error
          ? err.message
          : "Izin kamera ditolak atau perangkat tidak memiliki kamera aktif.";
      setCameraError(
        `Kamera tidak dapat dijalankan (${message}). Pastikan izin kamera diaktifkan pada browser.`
      );
    }
  };

  if (!hasEmployeeLink) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-warning-soft/50 p-4 text-sm text-amber-900">
            <AlertCircle className="h-5 w-5 shrink-0 text-warning mt-0.5" />
            <div>
              <p className="font-semibold">Akun Belum Terhubung ke Karyawan</p>
              <p className="mt-1 text-xs">
                Akun Anda belum ditautkan ke data karyawan manapun. Hubungi
                Super Admin untuk menghubungkan akun sebelum melakukan absensi QR.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5 max-w-2xl mx-auto">
      {/* Status Sesi Terbuka Hari Ini */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Scanner Absensi QR Dinamis</CardTitle>
            <CardDescription>
              Kode Karyawan: <strong>{employeeCode}</strong> • Pilih mode
              Check-in atau Check-out lalu arahkan kamera ke layar QR.
            </CardDescription>
          </div>
          <Badge variant={openSessions.length > 0 ? "success" : "default"} dot>
            {openSessions.length > 0
              ? `${openSessions.length} Sesi Terbuka`
              : "Tidak Ada Sesi Open"}
          </Badge>
        </CardHeader>

        <CardContent className="space-y-5">
          {openSessions.length > 0 && (
            <div className="space-y-2">
              {openSessions.map((ses) => (
                <div
                  key={ses.id}
                  className="flex flex-col gap-1 rounded-xl border border-border bg-background/70 p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-semibold text-text-primary">
                      {ses.sessionName} ({formatTanggalSingkat(ses.workDate)})
                    </p>
                    <p className="text-text-secondary">
                      Batas terlambat: {formatWaktu(ses.checkInDeadline)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant={ses.hasCheckedIn ? "success" : "default"}>
                      In: {ses.hasCheckedIn ? formatWaktu(ses.checkInAt) : "Belum"}
                    </Badge>
                    <Badge variant={ses.hasCheckedOut ? "info" : "default"}>
                      Out:{" "}
                      {ses.hasCheckedOut ? formatWaktu(ses.checkOutAt) : "Belum"}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Pilihan Check-in / Check-out */}
          <div className="grid grid-cols-2 gap-3">
            <Button
              variant={actionType === "check_in" ? "primary" : "outline"}
              size="lg"
              onClick={() => setActionType("check_in")}
              leftIcon={<LogIn className="h-4 w-4" />}
            >
              Check-in (Masuk)
            </Button>
            <Button
              variant={actionType === "check_out" ? "primary" : "outline"}
              size="lg"
              onClick={() => setActionType("check_out")}
              leftIcon={<LogOut className="h-4 w-4" />}
            >
              Check-out (Pulang)
            </Button>
          </div>

          {/* Area Kamera */}
          <div className="space-y-3">
            <div className="relative overflow-hidden rounded-2xl border border-border bg-slate-950/95 min-h-64 flex items-center justify-center">
              <div id="qr-reader-region" className="w-full" />
              {!cameraActive && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white/90">
                  <ScanLine className="mb-3 h-10 w-10 text-primary" />
                  <p className="text-sm font-semibold">
                    Kamera Siap Memindai QR Code
                  </p>
                  <p className="mt-1 text-xs text-slate-300 max-w-xs">
                    Tekan tombol di bawah untuk mengaktifkan kamera perangkat
                    Anda.
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {!cameraActive ? (
                <Button
                  className="w-full"
                  size="lg"
                  onClick={startCamera}
                  disabled={submitting}
                  leftIcon={<Camera className="h-4 w-4" />}
                >
                  Aktifkan Kamera Scanner
                </Button>
              ) : (
                <Button
                  className="w-full"
                  size="lg"
                  variant="danger"
                  onClick={stopCamera}
                  leftIcon={<CameraOff className="h-4 w-4" />}
                >
                  Hentikan Kamera
                </Button>
              )}
            </div>

            {cameraError && (
              <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-danger-soft/50 p-3 text-xs text-red-900">
                <AlertCircle className="h-4 w-4 shrink-0 text-danger mt-0.5" />
                <span>{cameraError}</span>
              </div>
            )}
          </div>

          {/* Feedback Hasil Scan */}
          {feedback && (
            <div
              className={
                feedback.ok
                  ? "flex items-start gap-3 rounded-xl border border-green-200 bg-success-soft/50 p-4 text-xs text-green-900"
                  : "flex items-start gap-3 rounded-xl border border-red-200 bg-danger-soft/50 p-4 text-xs text-red-900"
              }
            >
              {feedback.ok ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-success mt-0.5" />
              ) : (
                <AlertCircle className="h-5 w-5 shrink-0 text-danger mt-0.5" />
              )}
              <div className="space-y-1">
                <p className="font-semibold text-sm">{feedback.message}</p>
                {feedback.serverTimeIso && (
                  <p>
                    Waktu Server: <strong>{formatWaktu(feedback.serverTimeIso)}</strong>
                    {feedback.sessionName ? ` • ${feedback.sessionName}` : ""}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Fallback Token Manual (mis. untuk testing desktop tanpa webcam) */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitScannedToken(manualToken);
            }}
            className="border-t border-border pt-4 space-y-2.5"
          >
            <p className="text-xs font-medium text-text-secondary">
              Alternatif Input Token Manual (jika kamera tidak tersedia):
            </p>
            <div className="flex gap-2">
              <Input
                placeholder="Tempel token Base45 QR di sini..."
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value)}
              />
              <Button
                type="submit"
                variant="outline"
                isLoading={submitting}
                disabled={!manualToken.trim()}
              >
                Kirim
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
