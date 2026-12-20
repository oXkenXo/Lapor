import { NextRequest, NextResponse } from "next/server";
import {
  buildForwardTemplate,
  buildLocalSummary,
  determineRouting,
  ReportPayload,
  retrieveKnowledge,
  synthesizeWithGemini,
} from "@/lib/rag";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const payload = (await req.json()) as ReportPayload;
    if (!payload.lokasiDetail || !payload.kronologi) {
      return NextResponse.json({ error: "Titik lokasi dan kronologi wajib diisi." }, { status: 400 });
    }

    const routing = determineRouting(payload);
    const retrieved = await retrieveKnowledge(payload);
    const apiKey = payload.geminiApiKey || process.env.GEMINI_API_KEY || "";
    let summary = buildLocalSummary(payload, routing);
    let usedGemini = false;

    if (apiKey) {
      try {
        summary = await synthesizeWithGemini(apiKey, payload, routing, retrieved);
        usedGemini = true;
      } catch {
        // Fallback otomatis ke sintesis RAG lokal tanpa pesan error ke pengguna
      }
    }

    return NextResponse.json({
      routing,
      retrieved,
      summary,
      usedGemini,
      forwardTemplate: buildForwardTemplate(payload, routing),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Terjadi kesalahan server." },
      { status: 500 }
    );
  }
}
