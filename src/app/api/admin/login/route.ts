import { NextRequest, NextResponse } from "next/server";
import { getDb, verifyPassword } from "@/lib/db";
import { signToken } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const { username, password } = (await req.json()) as { username?: string; password?: string };
  const db = getDb();
  const admin = db
    .prepare("SELECT * FROM admins WHERE username = ?")
    .get(String(username || "").trim()) as
    | { username: string; display_name: string; password_hash: string }
    | undefined;

  if (!admin || !verifyPassword(String(password || ""), admin.password_hash)) {
    return NextResponse.json({ error: "Username atau password salah." }, { status: 401 });
  }

  const token = signToken({
    username: admin.username,
    displayName: admin.display_name,
    exp: Date.now() + 12 * 60 * 60 * 1000,
  });

  return NextResponse.json({ token, username: admin.username, displayName: admin.display_name });
}
