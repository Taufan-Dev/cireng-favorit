import { z } from "zod";

export const employmentStatusEnum = z.enum(["active", "inactive", "resigned"]);

export const createEmployeeSchema = z.object({
  employeeCode: z
    .string()
    .trim()
    .min(2, "Kode karyawan minimal 2 karakter")
    .max(30, "Kode karyawan maksimal 30 karakter")
    .regex(
      /^[A-Za-z0-9_-]+$/,
      "Kode karyawan hanya boleh berisi huruf, angka, tanda hubung (-), atau garis bawah (_)"
    ),
  fullName: z
    .string()
    .trim()
    .min(2, "Nama karyawan minimal 2 karakter")
    .max(150, "Nama karyawan maksimal 150 karakter"),
  phone: z
    .string()
    .trim()
    .max(20, "Nomor telepon maksimal 20 karakter")
    .optional()
    .or(z.literal("")),
  address: z
    .string()
    .trim()
    .max(500, "Alamat maksimal 500 karakter")
    .optional()
    .or(z.literal("")),
  position: z
    .string()
    .trim()
    .min(2, "Jabatan minimal 2 karakter")
    .max(100, "Jabatan maksimal 100 karakter"),
  joinDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal bergabung tidak valid (YYYY-MM-DD)"),
  employmentStatus: employmentStatusEnum.default("active"),
  profileId: z.string().uuid("ID akun tidak valid").optional().or(z.literal("")),
});

export const updateEmployeeSchema = createEmployeeSchema.extend({
  id: z.string().uuid("ID karyawan tidak valid"),
});

export const toggleEmployeeStatusSchema = z.object({
  id: z.string().uuid("ID karyawan tidak valid"),
  employmentStatus: employmentStatusEnum,
  reason: z
    .string()
    .trim()
    .max(300, "Catatan maksimal 300 karakter")
    .optional()
    .or(z.literal("")),
});

export const linkEmployeeAccountSchema = z.object({
  employeeId: z.string().uuid("ID karyawan tidak valid"),
  profileId: z.string().uuid("ID akun tidak valid").nullable(),
});

export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;
export type ToggleEmployeeStatusInput = z.infer<typeof toggleEmployeeStatusSchema>;
export type LinkEmployeeAccountInput = z.infer<typeof linkEmployeeAccountSchema>;
