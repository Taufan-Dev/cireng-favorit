"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { KeyRound, ShieldCheck, User as UserIcon } from "lucide-react";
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
import { ROLE_LABELS } from "@/lib/constants/navigation";
import type { AuthenticatedUser } from "@/lib/auth/session";
import {
  changeOwnPasswordAction,
  updateOwnProfileAction,
} from "@/features/auth/actions";

export function ProfileManagementClient({
  user,
}: {
  user: AuthenticatedUser;
}) {
  const router = useRouter();
  const { showToast } = useToast();

  const [fullName, setFullName] = React.useState(user.fullName);
  const [phone, setPhone] = React.useState(user.phone ?? "");
  const [savingProfile, setSavingProfile] = React.useState(false);

  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [savingPassword, setSavingPassword] = React.useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    const res = await updateOwnProfileAction({ fullName, phone });
    setSavingProfile(false);

    if (!res.success) {
      showToast({
        type: "error",
        title: "Gagal Memperbarui Profil",
        description: res.message,
      });
      return;
    }

    showToast({
      type: "success",
      title: "Profil Diperbarui",
      description: res.message,
    });
    router.refresh();
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPassword(true);
    const res = await changeOwnPasswordAction({ newPassword, confirmPassword });
    setSavingPassword(false);

    if (!res.success) {
      showToast({
        type: "error",
        title: "Gagal Mengubah Password",
        description: res.message,
      });
      return;
    }

    setNewPassword("");
    setConfirmPassword("");
    showToast({
      type: "success",
      title: "Password Diperbarui",
      description: res.message,
    });
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <UserIcon className="h-5 w-5 text-primary" />
            <div>
              <CardTitle>Informasi Profil Akun</CardTitle>
              <CardDescription>
                Perbarui nama tampilan dan nomor telepon Anda.
              </CardDescription>
            </div>
          </div>
          <Badge variant="primary">{ROLE_LABELS[user.role]}</Badge>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <Input
              label="Email Akun"
              value={user.email}
              disabled
              helperText="Email dikelola oleh Super Admin melalui manajemen akun."
            />
            <Input
              label="Nama Lengkap"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
            <Input
              label="Nomor Telepon"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0812xxxxxxxx"
            />

            {user.employee && (
              <div className="rounded-lg border border-border bg-background p-3.5 text-xs space-y-1">
                <p className="font-semibold text-text-primary flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-success" />
                  Terhubung dengan Data Karyawan
                </p>
                <p className="text-text-secondary">
                  Kode: <strong>{user.employee.employeeCode}</strong> • Jabatan:{" "}
                  <strong>{user.employee.position}</strong>
                </p>
              </div>
            )}

            <div className="flex justify-end">
              <Button type="submit" isLoading={savingProfile}>
                Simpan Profil
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-5 w-5 text-primary" />
            <div>
              <CardTitle>Keamanan & Password</CardTitle>
              <CardDescription>
                Gunakan password kuat minimal 8 karakter.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleChangePassword} className="space-y-4">
            <Input
              label="Password Baru"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimal 8 karakter"
              required
            />
            <Input
              label="Konfirmasi Password Baru"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ulangi password baru"
              required
            />

            <div className="flex justify-end">
              <Button
                type="submit"
                variant="outline"
                isLoading={savingPassword}
              >
                Perbarui Password
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
