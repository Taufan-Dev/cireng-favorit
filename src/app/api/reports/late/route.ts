import { NextRequest, NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/auth/guards";
import { getAttendanceRecapData } from "@/features/attendance/actions";
import { buildLateReportPdfBuffer } from "@/lib/pdf/generator";
import type { RecapPeriod } from "@/lib/attendance/late-calculator";

export async function GET(request: NextRequest) {
  const auth = await authorizeApiRole(["super_admin", "admin"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const sp = request.nextUrl.searchParams;
  const periodParam = sp.get("period");
  const period: RecapPeriod =
    periodParam === "daily" || periodParam === "weekly"
      ? periodParam
      : "monthly";
  const referenceDate = sp.get("date") ?? undefined;
  const employeeId = sp.get("employeeId") ?? "all";

  const data = await getAttendanceRecapData({
    period,
    referenceDate,
    employeeId,
    status: "late",
  });

  if (data.error) {
    return NextResponse.json({ error: data.error }, { status: 400 });
  }

  const pdfBuffer = await buildLateReportPdfBuffer({
    startDate: data.startDate,
    endDate: data.endDate,
    rows: data.rows.map((r) => ({
      workDate: r.workDate,
      employeeCode: r.employeeCode,
      employeeName: r.employeeName,
      sessionName: r.sessionName,
      checkInAt: r.checkInAt,
      lateMinutes: r.lateMinutes,
      notes: r.notes,
    })),
  });

  const filename = `laporan-keterlambatan-${data.startDate}-sd-${data.endDate}.pdf`;

  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
