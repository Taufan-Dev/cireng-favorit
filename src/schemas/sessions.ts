import { z } from "zod";

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;
const timeHHMMRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

const sessionBaseObject = z.object({
  sessionName: z
    .string()
    .trim()
    .min(3, "Nama sesi minimal 3 karakter")
    .max(150, "Nama sesi maksimal 150 karakter"),
  workDate: z
    .string()
    .regex(isoDateRegex, "Tanggal kerja harus berformat YYYY-MM-DD"),
  startTime: z
    .string()
    .regex(timeHHMMRegex, "Jam mulai harus berformat HH:MM (24 jam)"),
  endTime: z
    .string()
    .regex(timeHHMMRegex, "Jam selesai harus berformat HH:MM (24 jam)"),
  checkInDeadline: z
    .string()
    .regex(
      timeHHMMRegex,
      "Batas keterlambatan harus berformat HH:MM (24 jam)"
    ),
});

function validateTimeOrdering(
  data: {
    startTime: string;
    endTime: string;
    checkInDeadline: string;
  },
  ctx: z.RefinementCtx
) {
  if (data.endTime <= data.startTime) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Jam selesai sesi harus lebih akhir dari jam mulai",
      path: ["endTime"],
    });
  }
  if (
    data.checkInDeadline < data.startTime ||
    data.checkInDeadline > data.endTime
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message:
        "Batas keterlambatan harus berada di antara jam mulai dan jam selesai",
      path: ["checkInDeadline"],
    });
  }
}

export const createSessionSchema =
  sessionBaseObject.superRefine(validateTimeOrdering);

export const updateSessionSchema = sessionBaseObject
  .extend({
    id: z.string().uuid("ID sesi tidak valid"),
  })
  .superRefine(validateTimeOrdering);

export const transitionSessionSchema = z
  .object({
    id: z.string().uuid("ID sesi tidak valid"),
    targetStatus: z.enum(["open", "closed", "cancelled"]),
    reason: z
      .string()
      .trim()
      .max(300, "Alasan maksimal 300 karakter")
      .optional()
      .or(z.literal("")),
  })
  .superRefine((data, ctx) => {
    if (
      data.targetStatus === "cancelled" &&
      (!data.reason || data.reason.trim().length < 5)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Alasan pembatalan sesi wajib diisi (minimal 5 karakter)",
        path: ["reason"],
      });
    }
  });

export const upsertEmployeeScheduleSchema = z
  .object({
    employeeId: z.string().uuid("Karyawan wajib dipilih"),
    dayOfWeek: z.number().int().min(0).max(6),
    shiftStart: z
      .string()
      .regex(timeHHMMRegex, "Jam masuk harus berformat HH:MM"),
    shiftEnd: z
      .string()
      .regex(timeHHMMRegex, "Jam pulang harus berformat HH:MM"),
    graceMinutes: z
      .number({ message: "Toleransi menit harus berupa angka" })
      .int("Toleransi harus bilangan bulat")
      .min(0, "Toleransi tidak boleh negatif")
      .max(180, "Toleransi maksimal 180 menit"),
    isActive: z.boolean().default(true),
  })
  .refine((data) => data.shiftEnd > data.shiftStart, {
    message: "Jam pulang harus lebih akhir dari jam masuk",
    path: ["shiftEnd"],
  });

export type CreateSessionInput = z.infer<typeof createSessionSchema>;
export type UpdateSessionInput = z.infer<typeof updateSessionSchema>;
export type TransitionSessionInput = z.infer<typeof transitionSessionSchema>;
export type UpsertEmployeeScheduleInput = z.infer<
  typeof upsertEmployeeScheduleSchema
>;
