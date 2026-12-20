import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const clean = decodeURIComponent(code || "").trim().toUpperCase();
  const db = await getDb();
  const row = await db.get(
      `SELECT code, created_at, lokasi_detail, nominal, status, destination, admin_note, incident_datetime, vehicle_type
       FROM reports WHERE UPPER(code) = ?`,
      clean
    );

  if (!row) {
    return NextResponse.json({ error: "Kode tiket tidak ditemukan." }, { status: 404 });
  }

  const logs = await db.all(
    "SELECT status, destination, note, created_at FROM report_logs WHERE report_code = ? ORDER BY id ASC",
    String(row.code)
  );

  return NextResponse.json({ report: row, logs });
}
