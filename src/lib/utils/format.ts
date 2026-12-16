/**
 * Utilitas pemformatan mata uang Rupiah (IDR) dan tanggal/waktu Indonesia.
 */

const idrFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const dateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "long",
  year: "numeric",
});

const shortDateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

const timeFormatter = new Intl.DateTimeFormat("id-ID", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

export function formatRupiah(amount: number): string {
  if (!Number.isFinite(amount)) return "Rp0";
  return idrFormatter.format(amount);
}

export function formatTanggal(date: Date | string | null | undefined): string {
  if (!date) return "-";
  const parsed = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(parsed.getTime())) return "-";
  return dateFormatter.format(parsed);
}

export function formatTanggalSingkat(
  date: Date | string | null | undefined
): string {
  if (!date) return "-";
  const parsed = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(parsed.getTime())) return "-";
  return shortDateFormatter.format(parsed);
}

export function formatWaktu(date: Date | string | null | undefined): string {
  if (!date) return "--:--";
  const parsed = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(parsed.getTime())) return "--:--";
  return `${timeFormatter.format(parsed)} WIB`;
}
