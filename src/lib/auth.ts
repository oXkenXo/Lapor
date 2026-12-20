import crypto from "node:crypto";
import { NextRequest } from "next/server";

const ADMIN_SECRET = process.env.ADMIN_SECRET || "laportarif-dev-secret-change-in-prod";

export interface AdminTokenPayload {
  username: string;
  displayName: string;
  exp: number;
}

export function signToken(payload: AdminTokenPayload): string {
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", ADMIN_SECRET).update(data).digest("base64url");
  return `${data}.${sig}`;
}

export function verifyToken(token: string | null | undefined): AdminTokenPayload | null {
  if (!token || !token.includes(".")) return null;
  const [data, sig] = token.split(".");
  const expected = crypto.createHmac("sha256", ADMIN_SECRET).update(data).digest("base64url");
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as AdminTokenPayload;
    if (parsed.exp && Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getAdminFromRequest(req: NextRequest): AdminTokenPayload | null {
  const auth = req.headers.get("authorization") || "";
  const bearer = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  const queryToken = req.nextUrl.searchParams.get("token") || "";
  return verifyToken(bearer || queryToken);
}
