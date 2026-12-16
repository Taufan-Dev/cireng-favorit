import { z } from "zod";

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const createPayrollDraftSchema = z
  .object({
    periodStart: z
      .string()
      .regex(isoDateRegex, "Tanggal awal periode harus berformat YYYY-MM-DD"),
    periodEnd: z
      .string()
      .regex(isoDateRegex, "Tanggal akhir periode harus berformat YYYY-MM-DD"),
    wageMode: z.enum(["daily", "monthly"]).default("daily"),
    notes: z
      .string()
      .trim()
      .max(500, "Catatan maksimal 500 karakter")
      .optional()
      .or(z.literal("")),
  })
  .refine((data) => data.periodEnd >= data.periodStart, {
    message: "Tanggal akhir periode tidak boleh lebih awal dari tanggal awal",
    path: ["periodEnd"],
  });

export const upsertDailyEarningSchema = z.object({
  employeeId: z.string().uuid("Karyawan wajib dipilih"),
  workDate: z
    .string()
    .regex(isoDateRegex, "Tanggal kerja harus berformat YYYY-MM-DD"),
  entryType: z.enum(["daily_incentive", "daily_bonus", "extra_earning"]),
  title: z
    .string()
    .trim()
    .min(2, "Judul penghasilan minimal 2 karakter")
    .max(150, "Judul maksimal 150 karakter"),
  description: z
    .string()
    .trim()
    .max(500, "Keterangan maksimal 500 karakter")
    .optional()
    .or(z.literal("")),
  dailyWageOverride: z
    .number()
    .finite()
    .min(0, "Gaji harian tidak boleh negatif")
    .nullable()
    .optional(),
  amount: z
    .number({ message: "Nominal harus berupa angka" })
    .finite("Nominal tidak valid")
    .min(0, "Nominal tidak boleh negatif"),
});

export const revisePayrollSchema = z.object({
  payrollId: z.string().uuid("ID payroll tidak valid"),
  reason: z
    .string()
    .trim()
    .min(5, "Alasan revisi wajib diisi (minimal 5 karakter)")
    .max(1000, "Alasan maksimal 1000 karakter"),
});

export type CreatePayrollDraftInput = z.infer<typeof createPayrollDraftSchema>;
export type UpsertDailyEarningInput = z.infer<typeof upsertDailyEarningSchema>;
export type RevisePayrollInput = z.infer<typeof revisePayrollSchema>;
