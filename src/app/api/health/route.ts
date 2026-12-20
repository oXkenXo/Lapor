import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const db = await getDb();
  const totalReports = Number((await db.get<{ c: number }>("SELECT COUNT(*) AS c FROM reports"))?.c ?? 0);
  return NextResponse.json({ ok: true, stack: process.env.TURSO_DATABASE_URL ? "nextjs+turso+rag" : "nextjs+sqlite+rag", totalReports });
}
