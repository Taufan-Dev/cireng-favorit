"use client";

import * as React from "react";
import Link from "next/link";
import {
  Maximize2,
  Minimize2,
  QrCode,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  Select,
  Skeleton,
} from "@/components/ui";
import { formatTanggal, formatWaktu } from "@/lib/utils/format";

export interface OpenQrSessionItem {
  id: string;
  sessionName: string;
  workDate: string;
  startTime: string;
  endTime: string;
  checkInDeadline: string;
}

interface QrTokenResponse {
  token: string;
  qrDataUrl: string;
  sessionId: string;
  sessionName: string;
  workDate: string;
  checkInDeadline: string;
  timeStep: number;
  stepSeconds: number;
  serverTimeIso: string;
  expiresAtIso: string;
  remainingMs: number;
}

export function QrDisplayClient({
  openSessions,
  sessionsManageHref,
}: {
  openSessions: OpenQrSessionItem[];
  sessionsManageHref: string;
}) {
  const [selectedSessionId, setSelectedSessionId] = React.useState<string>(
    openSessions[0]?.id ?? ""
  );
  const [qrData, setQrData] = React.useState<QrTokenResponse | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [countdownSec, setCountdownSec] = React.useState(5);
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  const selectedSession = React.useMemo(
    () => openSessions.find((s) => s.id === selectedSessionId) ?? null,
    [openSessions, selectedSessionId]
  );

  const fetchLatestToken = React.useCallback(async (sessionId: string) => {
    if (!sessionId) return;
    try {
      const res = await fetch(
        `/api/qr/token?sessionId=${encodeURIComponent(sessionId)}`,
        { cache: "no-store" }
      );
      const body = await res.json();
      if (!res.ok) {
        setErrorMsg(body.error ?? "Gagal memuat token QR terbaru.");
        return;
      }
      setErrorMsg(null);
      setQrData(body as QrTokenResponse);
      const remSec = Math.max(
        1,
        Math.ceil(((body as QrTokenResponse).remainingMs || 5000) / 1000)
      );
      setCountdownSec(remSec);
    } catch {
      setErrorMsg("Koneksi ke server terputus saat mengambil QR terbaru.");
    }
  }, []);

  React.useEffect(() => {
    if (!selectedSessionId) return;

    const initialTimer = setTimeout(() => {
      void fetchLatestToken(selectedSessionId);
    }, 0);

    const refreshTimer = setInterval(() => {
      void fetchLatestToken(selectedSessionId);
    }, 5000);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(refreshTimer);
    };
  }, [selectedSessionId, fetchLatestToken]);

  React.useEffect(() => {
    if (!qrData) return;
    const tick = setInterval(() => {
      const msLeft = Math.max(
        0,
        new Date(qrData.expiresAtIso).getTime() - Date.now()
      );
      setCountdownSec(Math.max(0, Math.ceil(msLeft / 1000)));
    }, 500);
    return () => clearInterval(tick);
  }, [qrData]);

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement && containerRef.current) {
      await containerRef.current.requestFullscreen();
      setIsFullscreen(true);
    } else if (document.fullscreenElement) {
      await document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  React.useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  if (openSessions.length === 0) {
    return (
      <Card>
        <CardContent>
          <EmptyState
            title="Tidak Ada Sesi Absensi yang Terbuka (Open)"
            description="Dynamic QR Code hanya dapat ditampilkan saat ada sesi absensi berstatus Open. Buka sesi terlebih dahulu pada menu Sesi Absensi."
            icon={<QrCode className="h-7 w-7" />}
            action={
              <Link
                href={sessionsManageHref}
                className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-white hover:bg-primary-dark"
              >
                Kelola Sesi Absensi
              </Link>
            }
          />
        </CardContent>
      </Card>
    );
  }

  const stepSeconds = qrData?.stepSeconds ?? 5;
  const progressPct = Math.min(
    100,
    Math.max(0, (countdownSec / stepSeconds) * 100)
  );

  return (
    <div ref={containerRef} className="space-y-5 bg-background">
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Tampilan Dynamic QR Code Absensi</CardTitle>
            <CardDescription>
              QR Code otomatis diperbarui setiap 5 detik menggunakan Base45 +
              HMAC-SHA256 server-side.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-2 sm:pt-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchLatestToken(selectedSessionId)}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Refresh Manual
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={toggleFullscreen}
              leftIcon={
                isFullscreen ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )
              }
            >
              {isFullscreen ? "Keluar Layar Penuh" : "Layar Penuh"}
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          <div className="max-w-md">
            <Select
              label="Pilih Sesi Aktif (Open)"
              value={selectedSessionId}
              onChange={(e) => setSelectedSessionId(e.target.value)}
              options={openSessions.map((s) => ({
                label: `${s.sessionName} — ${formatTanggal(s.workDate)}`,
                value: s.id,
              }))}
            />
          </div>

          {errorMsg ? (
            <ErrorState
              title="Gagal Menghasilkan QR Code"
              description={errorMsg}
              onRetry={() => fetchLatestToken(selectedSessionId)}
            />
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-center">
              {/* QR Canvas Card */}
              <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-surface p-6 sm:p-8 shadow-xs">
                <div className="mb-3 flex items-center gap-2">
                  <Badge variant="success" dot>
                    QR Aktif (Open)
                  </Badge>
                  <Badge variant="primary">
                    Refresh dalam {countdownSec}d
                  </Badge>
                </div>

                {!qrData || qrData.sessionId !== selectedSessionId ? (
                  <Skeleton className="h-72 w-72 rounded-xl" />
                ) : (
                  <div className="rounded-xl border border-border bg-white p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={qrData.qrDataUrl}
                      alt={`QR Code Absensi ${qrData.sessionName}`}
                      className="h-64 w-64 sm:h-72 sm:w-72 object-contain"
                    />
                  </div>
                )}

                {/* Progress Bar 5 Detik */}
                <div className="mt-4 w-full max-w-xs space-y-1.5">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                    <div
                      style={{ width: `${progressPct}%` }}
                      className="h-full rounded-full bg-primary transition-all duration-300"
                    />
                  </div>
                  <p className="text-center text-[11px] font-mono text-text-secondary">
                    Time Step: {qrData?.timeStep ?? "—"} • Sinkronisasi Server
                  </p>
                </div>
              </div>

              {/* Informasi Sesi & Keamanan */}
              <div className="space-y-4">
                {selectedSession && (
                  <div className="rounded-xl border border-border bg-background/70 p-4 space-y-2.5">
                    <h3 className="text-sm font-semibold text-text-primary">
                      Informasi Sesi Berjalan
                    </h3>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="text-text-secondary block">Sesi</span>
                        <strong className="text-text-primary">
                          {selectedSession.sessionName}
                        </strong>
                      </div>
                      <div>
                        <span className="text-text-secondary block">
                          Tanggal Kerja
                        </span>
                        <strong className="text-text-primary">
                          {formatTanggal(selectedSession.workDate)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-text-secondary block">
                          Jam Kerja
                        </span>
                        <strong className="text-text-primary">
                          {formatWaktu(selectedSession.startTime)} –{" "}
                          {formatWaktu(selectedSession.endTime)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-text-secondary block">
                          Batas Terlambat
                        </span>
                        <strong className="text-warning">
                          {formatWaktu(selectedSession.checkInDeadline)}
                        </strong>
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex items-start gap-2.5 rounded-xl border border-green-200 bg-success-soft/40 p-4 text-xs text-green-900">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-success mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold">
                      Proteksi Base45 + HMAC-SHA256 Aktif
                    </p>
                    <p className="leading-relaxed">
                      Secret HMAC hanya tersimpan di server. Token divalidasi
                      terhadap signature kriptografis, langkah waktu 5 detik,
                      anti-replay nonce, dan anti-duplikasi absensi.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-warning-soft/40 p-4 text-xs text-amber-900">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-warning mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold">
                      Catatan Keamanan Operasional (PRD 8.4)
                    </p>
                    <p className="leading-relaxed">
                      Dynamic QR Code menekan risiko titip absen jarak jauh,
                      namun foto/screenshot QR masih berpotensi dipakai jika
                      dikirim dan dipindai dalam jendela toleransi beberapa detik
                      yang sama. Tetap gunakan pengawasan di lokasi absensi.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
