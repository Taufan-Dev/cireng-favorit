import { NextRequest, NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/auth/guards";
import { getAttendanceRecapData } from "@/features/attendance/actions";
import { buildAttendanceReportPdfBuffer } from "@/lib/pdf/generator";
import type { RecapPeriod } from "@/lib/attendance/late-calculator";

export async function GET(request: NextRequest) {
  const auth = await authorizeApiRole(["super_admin", "admin", "employee"]);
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
  const personal = sp.get("personal") === "1" || auth.user.role === "employee";
  const employeeId = personal ? undefined : sp.get("employeeId") ?? "all";
  const status = sp.get("status") ?? "all";

  const data = await getAttendanceRecapData({
    period,
    referenceDate,
    employeeId,
    status,
    personalOnly: personal,
  });

  if (data.error) {
    return NextResponse.json({ error: data.error }, { status: 400 });
  }

  const pdfBuffer = await buildAttendanceReportPdfBuffer({
    title: personal
      ? "REKAP ABSENSI PRIBADI"
      : "LAPORAN REKAPITULASI ABSENSI KARYAWAN",
    startDate: data.startDate,
    endDate: data.endDate,
    summary: data.summary,
    rows: data.rows,
  });

  const filename = `rekap-absensi-${data.startDate}-sd-${data.endDate}.pdf`;

  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
