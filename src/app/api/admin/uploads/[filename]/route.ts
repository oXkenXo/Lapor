import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getAdminFromRequest } from "@/lib/auth";
import { UPLOADS_DIR } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  const admin = getAdminFromRequest(req);
  if (!admin) {
    return NextResponse.json({ error: "Akses foto privat hanya untuk admin." }, { status: 401 });
  }
  const { filename } = await context.params;
  const safeName = path.basename(decodeURIComponent(filename || ""));
  const fullPath = path.join(UPLOADS_DIR, safeName);
  if (!fs.existsSync(fullPath)) {
    return NextResponse.json({ error: "Foto tidak ditemukan." }, { status: 404 });
  }
  const ext = path.extname(safeName).toLowerCase();
  const mime = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
  const data = fs.readFileSync(fullPath);

  return new NextResponse(data, {
    status: 200,
    headers: { "Content-Type": mime, "Cache-Control": "private, max-age=300" },
  });
}
