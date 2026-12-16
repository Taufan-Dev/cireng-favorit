import { NextRequest, NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/auth/guards";
import { getPayrollDetailData } from "@/features/payroll/actions";
import { buildPayrollReportPdfBuffer } from "@/lib/pdf/generator";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ payrollId: string }> }
) {
  const auth = await authorizeApiRole(["super_admin", "admin"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { payrollId } = await context.params;
  const result = await getPayrollDetailData(payrollId);

  if (result.error || !result.data) {
    return NextResponse.json(
      { error: result.error ?? "Data payroll tidak ditemukan." },
      { status: 404 }
    );
  }

  const { payroll, details } = result.data;
  const pdfBuffer = await buildPayrollReportPdfBuffer({
    periodStart: payroll.periodStart,
    periodEnd: payroll.periodEnd,
    status: payroll.status,
    totalEmployees: payroll.totalEmployees,
    totalBaseSalary: payroll.totalBaseSalary,
    totalIncentive: payroll.totalIncentive,
    totalDeductions: payroll.totalDeductions,
    grandTotal: payroll.grandTotal,
    details: details.map((d) => ({
      employeeCode: d.employeeCode,
      employeeName: d.employeeName,
      position: d.position,
      eligibleDays: d.eligibleDays,
      totalLateMinutes: d.totalLateMinutes,
      totalBaseSalary: d.totalBaseSalary,
      totalIncentive: d.totalIncentive,
      totalDeductions: d.totalDeductions,
      netSalary: d.netSalary,
    })),
  });

  const filename = `laporan-payroll-${payroll.periodStart}-sd-${payroll.periodEnd}.pdf`;

  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
