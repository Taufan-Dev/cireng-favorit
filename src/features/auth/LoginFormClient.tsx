"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  QrCode,
  ShieldCheck,
} from "lucide-react";
import { Button, Card, CardContent, Input, useToast } from "@/components/ui";
import { loginSchema } from "@/schemas/auth";
import { loginAction } from "@/features/auth/actions";

const REASON_MESSAGES: Record<
  string,
  { type: "warning" | "error" | "success"; text: string }
> = {
  session_expired: {
    type: "warning",
    text: "Sesi Anda telah berakhir atau Anda belum login. Silakan masuk kembali.",
  },
  inactive: {
    type: "error",
    text: "Akun Anda saat ini berstatus nonaktif. Hubungi Super Admin.",
  },
  missing_profile: {
    type: "error",
    text: "Profil pengguna belum terdaftar pada sistem. Hubungi Super Admin.",
  },
  config_error: {
    type: "error",
    text: "Konfigurasi Supabase (.env.local) belum terpasang atau belum lengkap.",
  },
  logged_out: {
    type: "success",
    text: "Anda telah keluar dari sistem dengan aman.",
  },
};

export function LoginFormClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<{
    email?: string;
    password?: string;
  }>({});
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const reasonKey = searchParams.get("reason") ?? "";
  const reasonBanner = REASON_MESSAGES[reasonKey];

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFieldErrors({});
    setServerError(null);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const flattened = parsed.error.flatten().fieldErrors;
      setFieldErrors({
        email: flattened.email?.[0],
        password: flattened.password?.[0],
      });
      return;
    }

    setIsSubmitting(true);
    const result = await loginAction(parsed.data);
    setIsSubmitting(false);

    if (!result.success || !result.data) {
      setServerError(result.message);
      showToast({
        type: "error",
        title: "Login Gagal",
        description: result.message,
      });
      return;
    }

    showToast({
      type: "success",
      title: "Login Berhasil",
      description: result.message,
    });
    router.replace(result.data.redirectTo);
    router.refresh();
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-2.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-white shadow-sm">
            <QrCode className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-text-primary">
              Cireng Favorit
            </h1>
            <p className="text-sm text-text-secondary">
              Sistem Absensi Dynamic QR & Penggajian Karyawan
            </p>
          </div>
        </div>

        <Card>
          <CardContent className="p-6 sm:p-7 space-y-5">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-text-primary">
                Masuk ke Akun Anda
              </h2>
              <p className="text-xs text-text-secondary">
                Gunakan email dan password yang terdaftar oleh pengelola.
              </p>
            </div>

            {reasonBanner && (
              <div
                className={
                  reasonBanner.type === "success"
                    ? "flex items-start gap-2.5 rounded-lg border border-green-200 bg-success-soft/50 p-3 text-xs text-green-900"
                    : reasonBanner.type === "warning"
                    ? "flex items-start gap-2.5 rounded-lg border border-amber-200 bg-warning-soft/50 p-3 text-xs text-amber-900"
                    : "flex items-start gap-2.5 rounded-lg border border-red-200 bg-danger-soft/50 p-3 text-xs text-red-900"
                }
              >
                {reasonBanner.type === "success" ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-success mt-0.5" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0 text-danger mt-0.5" />
                )}
                <span>{reasonBanner.text}</span>
              </div>
            )}

            {serverError && (
              <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-danger-soft/50 p-3 text-xs text-red-900">
                <AlertCircle className="h-4 w-4 shrink-0 text-danger mt-0.5" />
                <span>{serverError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <Input
                label="Email"
                type="email"
                placeholder="nama@cirengfavorit.id"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={fieldErrors.email}
                leftAddon={<Mail className="h-4 w-4" />}
                required
              />

              <Input
                label="Password"
                type={showPassword ? "text" : "password"}
                placeholder="Masukkan password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                error={fieldErrors.password}
                leftAddon={<Lock className="h-4 w-4" />}
                rightAddon={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword
                        ? "Sembunyikan password"
                        : "Tampilkan password"
                    }
                    className="text-text-secondary hover:text-text-primary cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                }
                required
              />

              <Button
                type="submit"
                className="w-full"
                size="lg"
                isLoading={isSubmitting}
              >
                Masuk
              </Button>
            </form>

            <div className="flex items-start gap-2.5 rounded-lg bg-background p-3 border border-border">
              <ShieldCheck className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <p className="text-xs text-text-secondary leading-relaxed">
                Autentikasi dan otorisasi peran diverifikasi langsung di server
                dan Row Level Security (RLS) PostgreSQL.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
