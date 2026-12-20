import { NextRequest, NextResponse } from "next/server";
import { getAdminFromRequest } from "@/lib/auth";
import { formatNow, getDb, ReportRow } from "@/lib/db";

export const runtime = "nodejs";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const admin = getAdminFromRequest(req);
  if (!admin) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 401 });
  }
  const { code } = await context.params;
  const clean = decodeURIComponent(code || "").trim().toUpperCase();
  const { status, destination, adminNote } = (await req.json()) as {
    status?: string;
    destination?: string;
    adminNote?: string;
  };

  const db = await getDb();
  const existing = await db.get<ReportRow>("SELECT * FROM reports WHERE UPPER(code) = ?", clean);
  if (!existing) {
    return NextResponse.json({ error: "Tiket tidak ditemukan." }, { status: 404 });
  }

  const newStatus = status || existing.status;
  const newDest = destination || existing.destination;
  const now = formatNow();
  const newNote =
    adminNote && adminNote.trim()
      ? adminNote.trim()
      : `Status diperbarui menjadi "${newStatus}" dengan tujuan penerusan: ${newDest} (${now}).`;

  await db.run(
    "UPDATE reports SET status = ?, destination = ?, admin_note = ? WHERE code = ?",
    newStatus,
    newDest,
    newNote,
    existing.code
  );
  await db.run(
    "INSERT INTO report_logs (report_code, status, destination, note, updated_by, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    existing.code, newStatus, newDest, newNote, admin.username, now);

  return NextResponse.json({ ok: true, code: existing.code, status: newStatus, destination: newDest });
}
