import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { get } from "@vercel/blob";
import { getAdminFromRequest } from "@/lib/auth";
import { UPLOADS_DIR, useBlobStorage } from "@/lib/db";

export const runtime = "nodejs";

function mimeFor(name: string): string {
  const ext = path.extname(name).toLowerCase();
  return ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
}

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
  if (!safeName) {
    return NextResponse.json({ error: "Foto tidak ditemukan." }, { status: 404 });
  }

  // Foto di Vercel Blob (private): diambil di server, tidak pernah ada URL publik.
  if (useBlobStorage()) {
    const result = await get(safeName, { access: "private" }).catch(() => null);
    if (!result || result.statusCode !== 200) {
      return NextResponse.json({ error: "Foto tidak ditemukan." }, { status: 404 });
    }
    return new NextResponse(result.stream, {
      status: 200,
      headers: {
        "Content-Type": result.blob.contentType || mimeFor(safeName),
        "Cache-Control": "private, max-age=300",
      },
    });
  }

  const fullPath = path.join(UPLOADS_DIR, safeName);
  if (!fs.existsSync(fullPath)) {
    return NextResponse.json({ error: "Foto tidak ditemukan." }, { status: 404 });
  }
  return new NextResponse(fs.readFileSync(fullPath), {
    status: 200,
    headers: { "Content-Type": mimeFor(safeName), "Cache-Control": "private, max-age=300" },
  });
}
