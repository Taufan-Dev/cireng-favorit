import { z } from "zod";

const timeHHMMRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

export const scanAttendanceSchema = z.object({
  token: z.string().trim().min(10, "Token QR Code tidak valid"),
  actionType: z.enum(["check_in", "check_out"]),
});

export const correctAttendanceSchema = z
  .object({
    recordId: z.string().uuid("ID record absensi tidak valid").optional().or(z.literal("")),
    employeeId: z.string().uuid("Karyawan wajib dipilih"),
    sessionId: z.string().uuid("Sesi absensi wajib dipilih"),
    newStatus: z.enum(["present", "late", "absent", "permission", "sick"]),
    newCheckInTime: z
      .string()
      .regex(timeHHMMRegex, "Format jam check-in harus HH:MM")
      .optional()
      .or(z.literal("")),
    newCheckOutTime: z
      .string()
      .regex(timeHHMMRegex, "Format jam check-out harus HH:MM")
      .optional()
      .or(z.literal("")),
    lateMinutes: z
      .number({ message: "Menit terlambat harus berupa angka" })
      .int("Menit terlambat harus bilangan bulat")
      .min(0, "Menit terlambat tidak boleh negatif")
      .max(1440, "Menit terlambat melebihi batas wajar"),
    reason: z
      .string()
      .trim()
      .min(5, "Alasan koreksi wajib diisi jelas (minimal 5 karakter)")
      .max(1000, "Alasan koreksi maksimal 1000 karakter"),
  })
  .superRefine((data, ctx) => {
    if (data.newCheckOutTime && !data.newCheckInTime) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Jam check-in wajib diisi jika jam check-out diisi",
        path: ["newCheckInTime"],
      });
    }
    if (
      data.newCheckInTime &&
      data.newCheckOutTime &&
      data.newCheckOutTime < data.newCheckInTime
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Jam check-out tidak boleh lebih awal dari jam check-in",
        path: ["newCheckOutTime"],
      });
    }
  });

export type ScanAttendanceInput = z.infer<typeof scanAttendanceSchema>;
export type CorrectAttendanceInput = z.infer<typeof correctAttendanceSchema>;
