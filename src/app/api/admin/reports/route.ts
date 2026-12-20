import { NextRequest, NextResponse } from "next/server";
import { getAdminFromRequest } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const admin = getAdminFromRequest(req);
  if (!admin) {
    return NextResponse.json({ error: "Akses ditolak. Silakan login admin." }, { status: 401 });
  }
  const db = await getDb();
  const reports = await db.all("SELECT * FROM reports ORDER BY id DESC");
  return NextResponse.json({ admin, reports });
}
