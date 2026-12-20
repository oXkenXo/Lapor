import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const db = getDb();
  const totalReports = Number((db.prepare("SELECT COUNT(*) AS c FROM reports").get() as { c: number }).c);
  return NextResponse.json({ ok: true, stack: "nextjs+sqlite+rag", totalReports });
}
