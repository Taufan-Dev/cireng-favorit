import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/ui/Toast";

export const metadata: Metadata = {
  title: {
    default: "Cireng Favorit — Sistem Absensi & Penggajian",
    template: "%s | Cireng Favorit",
  },
  description:
    "Sistem informasi manajemen karyawan, absensi Dynamic QR Code, insentif, potongan, dan penggajian UMKM Cireng Favorit.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#3B82F6",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className="h-full antialiased">
      <body className="min-h-full bg-background text-text-primary flex flex-col">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
