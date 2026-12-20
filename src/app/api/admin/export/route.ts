import { NextRequest, NextResponse } from "next/server";
import { getAdminFromRequest } from "@/lib/auth";
import { getDb, ReportRow } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const admin = getAdminFromRequest(req);
  if (!admin) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 401 });
  }
  const db = getDb();
  const rows = db.prepare("SELECT * FROM reports ORDER BY id DESC").all() as unknown as ReportRow[];
  const headers = [
    "Kode Tiket", "Tanggal Lapor", "Waktu Kejadian", "Kendaraan", "Area",
    "Lokasi", "Nominal", "Karcis", "Pembayaran", "Nama QRIS", "Ancaman", "Status", "Tujuan Penerusan",
  ];
  const csvRows = rows.map((r) => [
    r.code,
    `"${r.created_at}"`,
    `"${r.incident_datetime || ""}"`,
    r.vehicle_type,
    r.lokasi_kategori,
    `"${String(r.lokasi_detail || "").replace(/"/g, '""')}"`,
    r.nominal,
    r.karcis,
    r.pembayaran,
    `"${String(r.qris_recipient || "").replace(/"/g, '""')}"`,
    r.ancaman,
    r.status,
    `"${r.destination}"`,
  ]);
  const csv = [headers.join(","), ...csvRows.map((x) => x.join(","))].join("\n");

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="rekap-anonim-laportarif-B7.csv"',
    },
  });
}
