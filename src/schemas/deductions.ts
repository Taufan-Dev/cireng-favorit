import { z } from "zod";

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const deductionTypeEnum = z.enum(["late", "absence", "loan", "other"]);

const positiveMoneySchema = z
  .number({ message: "Nominal potongan harus berupa angka" })
  .finite("Nominal potongan tidak valid")
  .gt(0, "Nominal potongan harus lebih besar dari nol")
  .max(999999999999.99, "Nominal potongan melebihi batas maksimum");

const deductionBaseObject = z.object({
  employeeId: z.string().uuid("Karyawan wajib dipilih"),
  deductionType: deductionTypeEnum,
  title: z
    .string()
    .trim()
    .min(3, "Nama potongan minimal 3 karakter")
    .max(150, "Nama potongan maksimal 150 karakter"),
  description: z
    .string()
    .trim()
    .min(5, "Keterangan/alasan potongan wajib diisi jelas (minimal 5 karakter)")
    .max(1000, "Keterangan potongan maksimal 1000 karakter"),
  amount: positiveMoneySchema,
  deductionDate: z
    .string()
    .regex(isoDateRegex, "Tanggal potongan harus berformat YYYY-MM-DD"),
  payrollPeriodStart: z
    .string()
    .regex(isoDateRegex, "Tanggal awal periode payroll tidak valid")
    .optional()
    .or(z.literal("")),
  payrollPeriodEnd: z
    .string()
    .regex(isoDateRegex, "Tanggal akhir periode payroll tidak valid")
    .optional()
    .or(z.literal("")),
});

function validatePeriodPair(
  data: { payrollPeriodStart?: string; payrollPeriodEnd?: string },
  ctx: z.RefinementCtx
) {
  const hasStart = Boolean(data.payrollPeriodStart);
  const hasEnd = Boolean(data.payrollPeriodEnd);

  if (hasStart !== hasEnd) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message:
        "Jika menentukan periode payroll, tanggal awal dan tanggal akhir harus diisi keduanya",
      path: [hasStart ? "payrollPeriodEnd" : "payrollPeriodStart"],
    });
    return;
  }

  if (
    data.payrollPeriodStart &&
    data.payrollPeriodEnd &&
    data.payrollPeriodEnd < data.payrollPeriodStart
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Tanggal akhir periode payroll tidak boleh lebih awal dari tanggal awal",
      path: ["payrollPeriodEnd"],
    });
  }
}

export const createDeductionSchema =
  deductionBaseObject.superRefine(validatePeriodPair);

export const updateDeductionSchema = deductionBaseObject
  .extend({
    id: z.string().uuid("ID potongan tidak valid"),
  })
  .superRefine(validatePeriodPair);

export const voidDeductionSchema = z.object({
  id: z.string().uuid("ID potongan tidak valid"),
  voidReason: z
    .string()
    .trim()
    .min(5, "Alasan pembatalan potongan wajib diisi (minimal 5 karakter)")
    .max(500, "Alasan maksimal 500 karakter"),
});

export type CreateDeductionInput = z.infer<typeof createDeductionSchema>;
export type UpdateDeductionInput = z.infer<typeof updateDeductionSchema>;
export type VoidDeductionInput = z.infer<typeof voidDeductionSchema>;
