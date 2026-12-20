import { NextRequest, NextResponse } from "next/server";
import { formatNow, getDb, saveBase64Photo } from "@/lib/db";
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

    const db = await getDb();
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

    const count = Number((await db.get<{ c: number }>("SELECT COUNT(*) AS c FROM reports"))?.c ?? 0);
    const code = `LP-2026-${String(count + 1).padStart(3, "0")}`;
    const createdAt = formatNow();
    const photoFilename = await saveBase64Photo(payload.photoDataUrl, code);
    const isAnon = payload.isAnonymous !== false ? 1 : 0;
    const initialNote =
      "Laporan diterima dan tersimpan di database. Menunggu verifikasi admin (maks. 2 petugas) sebelum diteruskan ke instansi berwenang.";

    await db.run(`
      INSERT INTO reports (
        code, created_at, is_anonymous, reporter_name, reporter_role, reporter_nim, reporter_faculty, reporter_contact,
        incident_datetime, vehicle_type, lokasi_kategori, lokasi_detail, nominal, karcis, pembayaran, qris_recipient,
        atribut, ancaman, kronologi, photo_filename, rag_summary, status, destination, admin_note
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
      code,
      createdAt,
      isAnon,
      isAnon ? "" : String(payload.reporterName || "").slice(0, 120),
      String(payload.reporterRole || "").slice(0, 80),
      isAnon ? "" : String(payload.reporterNim || "").slice(0, 40),
      isAnon ? "" : String(payload.reporterFaculty || "").slice(0, 100),
      isAnon ? "" : String(payload.reporterContact || "").slice(0, 100),
      String(payload.incidentDatetime || "").slice(0, 40),
      String(payload.vehicleType || "motor").slice(0, 30),
      String(payload.lokasiKategori || "luar-kampus"),
      String(payload.lokasiDetail).slice(0, 200),
      Number(payload.nominal || 0),
      String(payload.karcis || "tidak-ada"),
      String(payload.pembayaran || "tunai"),
      String(payload.qrisRecipient || "").slice(0, 120),
      String(payload.atribut || "tanpa-atribut"),
      String(payload.ancaman || "tidak"),
      String(payload.kronologi).slice(0, 2000),
      photoFilename,
      summary,
      "Diterima",
      routing.shortName,
      initialNote
    );

    await db.run(`
      INSERT INTO report_logs (report_code, status, destination, note, updated_by, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `, code, "Diterima", routing.shortName, initialNote, "Sistem", createdAt);

    const webhookUrl = process.env.WEBHOOK_URL;
    if (webhookUrl) {
      const content = `🚨 Laporan Baru LaporTarif (${code})\nLokasi: ${payload.lokasiDetail}\nNominal: Rp${Number(payload.nominal).toLocaleString("id-ID")}\nTujuan: ${routing.shortName}\nAncaman: ${payload.ancaman}`;
      fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, text: content }),
      }).catch(() => {});
    }

    return NextResponse.json(
      {
        code,
        createdAt,
        routing,
        retrieved,
        summary,
        usedGemini,
        forwardTemplate: buildForwardTemplate(payload, routing, code),
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menyimpan laporan." },
      { status: 500 }
    );
  }
}
