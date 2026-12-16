import { NextRequest, NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { buildPayslipPdfBuffer } from "@/lib/pdf/generator";
import type { DailyCalculationRow } from "@/lib/payroll/calculator";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ payrollId: string }> }
) {
  const auth = await authorizeApiRole(["super_admin", "admin", "employee"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { payrollId } = await context.params;
  const requestedEmployeeId =
    request.nextUrl.searchParams.get("employeeId") ?? "";

  // Keamanan PRD 5.11 & 11.1: Employee hanya boleh mengakses slip gaji miliknya sendiri
  const targetEmployeeId =
    auth.user.role === "employee"
      ? auth.user.employee?.id
      : requestedEmployeeId || auth.user.employee?.id;

  if (!targetEmployeeId) {
    return NextResponse.json(
      { error: "Data karyawan target tidak ditemukan." },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();

  const [payrollRes, detailRes, empRes] = await Promise.all([
    supabase
      .from("payrolls")
      .select("id, period_start, period_end, status, published_at")
      .eq("id", payrollId)
      .maybeSingle(),
    supabase
      .from("payroll_details")
      .select("*")
      .eq("payroll_id", payrollId)
      .eq("employee_id", targetEmployeeId)
      .maybeSingle(),
    supabase
      .from("employees")
      .select("id, employee_code, full_name, position")
      .eq("id", targetEmployeeId)
      .maybeSingle(),
  ]);

  if (!payrollRes.data || !detailRes.data || !empRes.data) {
    return NextResponse.json(
      { error: "Slip gaji tidak ditemukan." },
      { status: 404 }
    );
  }

  // PRD 11.6: Employee hanya boleh mengunduh slip gaji yang sudah published/revised
  if (
    auth.user.role === "employee" &&
    payrollRes.data.status !== "published" &&
    payrollRes.data.status !== "revised"
  ) {
    return NextResponse.json(
      { error: "Slip gaji belum diterbitkan." },
      { status: 403 }
    );
  }

  const { data: itemsData } = await supabase
    .from("payroll_items")
    .select("item_type, title, description, amount")
    .eq("payroll_detail_id", detailRes.data.id)
    .order("created_at", { ascending: true });

  const snap = (detailRes.data.calculation_snapshot ?? {}) as {
    dailyRows?: DailyCalculationRow[];
  };

  const pdfBuffer = await buildPayslipPdfBuffer({
    employeeCode: empRes.data.employee_code,
    employeeName: empRes.data.full_name,
    position: empRes.data.position,
    periodStart: payrollRes.data.period_start,
    periodEnd: payrollRes.data.period_end,
    status: payrollRes.data.status,
    publishedAt: payrollRes.data.published_at,
    eligibleDays: detailRes.data.eligible_days,
    totalLateMinutes: detailRes.data.total_late_minutes,
    totalBaseSalary: Number(detailRes.data.total_base_salary),
    totalIncentive: Number(detailRes.data.total_incentive),
    totalDeductions: Number(detailRes.data.total_deductions),
    netSalary: Number(detailRes.data.net_salary),
    items: (itemsData ?? []).map((it) => ({
      itemType: it.item_type,
      title: it.title,
      description: it.description,
      amount: Number(it.amount),
    })),
    dailyRows: Array.isArray(snap.dailyRows) ? snap.dailyRows : [],
  });

  const filename = `slip-gaji-${empRes.data.employee_code}-${payrollRes.data.period_start}.pdf`;

  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
