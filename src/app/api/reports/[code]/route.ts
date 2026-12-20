import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const clean = decodeURIComponent(code || "").trim().toUpperCase();
  const db = getDb();
  const row = db
    .prepare(
      `SELECT code, created_at, lokasi_detail, nominal, status, destination, admin_note, incident_datetime, vehicle_type
       FROM reports WHERE UPPER(code) = ?`
    )
    .get(clean) as Record<string, unknown> | undefined;

  if (!row) {
    return NextResponse.json({ error: "Kode tiket tidak ditemukan." }, { status: 404 });
  }

  const logs = db
    .prepare("SELECT status, destination, note, created_at FROM report_logs WHERE report_code = ? ORDER BY id ASC")
    .all(String(row.code));

  return NextResponse.json({ report: row, logs });
}
