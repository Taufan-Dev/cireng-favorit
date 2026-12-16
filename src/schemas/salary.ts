import { z } from "zod";

const nonNegativeMoneySchema = z
  .number({ message: "Nominal harus berupa angka" })
  .finite("Nominal tidak valid")
  .min(0, "Nominal tidak boleh negatif")
  .max(999999999999.99, "Nominal melebihi batas maksimum");

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const salarySettingBaseSchema = z
  .object({
    baseSalary: nonNegativeMoneySchema,
    dailyIncentive: nonNegativeMoneySchema,
    latePenaltyPerMinute: nonNegativeMoneySchema,
    effectiveFrom: z
      .string()
      .regex(isoDateRegex, "Tanggal mulai berlaku harus berformat YYYY-MM-DD"),
    effectiveUntil: z
      .string()
      .regex(isoDateRegex, "Tanggal berakhir harus berformat YYYY-MM-DD")
      .optional()
      .or(z.literal("")),
    notes: z
      .string()
      .trim()
      .max(500, "Catatan maksimal 500 karakter")
      .optional()
      .or(z.literal("")),
  })
  .refine(
    (data) => !data.effectiveUntil || data.effectiveUntil >= data.effectiveFrom,
    {
      message:
        "Tanggal berakhir efektif tidak boleh lebih awal dari tanggal mulai berlaku",
      path: ["effectiveUntil"],
    }
  );

export const createIndividualSalarySchema = salarySettingBaseSchema.extend({
  employeeId: z.string().uuid("ID karyawan tidak valid"),
});

export const createBulkSalarySchema = salarySettingBaseSchema.extend({
  employeeIds: z
    .array(z.string().uuid("ID karyawan tidak valid"))
    .min(1, "Pilih minimal satu karyawan untuk pengaturan massal"),
});

export type CreateIndividualSalaryInput = z.infer<
  typeof createIndividualSalarySchema
>;
export type CreateBulkSalaryInput = z.infer<typeof createBulkSalarySchema>;
