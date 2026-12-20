import { NextRequest, NextResponse } from "next/server";
import { getAdminFromRequest } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const admin = getAdminFromRequest(req);
  if (!admin) {
    return NextResponse.json({ error: "Akses ditolak. Silakan login admin." }, { status: 401 });
  }
  const db = getDb();
  const reports = db.prepare("SELECT * FROM reports ORDER BY id DESC").all();
  return NextResponse.json({ admin, reports });
}
