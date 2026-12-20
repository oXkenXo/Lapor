import { formatNow, getDb, KnowledgeChunk } from "./db";

export interface ReportPayload {
  isAnonymous?: boolean;
  reporterName?: string;
  reporterRole?: string;
  reporterNim?: string;
  reporterFaculty?: string;
  reporterContact?: string;
  incidentDatetime?: string;
  vehicleType?: string;
  lokasiKategori: string;
  lokasiDetail: string;
  nominal: number;
  karcis: string;
  pembayaran: string;
  qrisRecipient?: string;
  atribut: string;
  ancaman: string;
  kronologi: string;
  photoDataUrl?: string;
  geminiApiKey?: string;
}

export interface RoutingResult {
  primary: string;
  shortName: string;
  isPolice: boolean;
  description: string;
  tags: string[];
  portalUrl: string;
}

export interface ScoredChunk {
  id: string;
  category: "law" | "solution";
  code: string;
  title: string;
  summary: string;
  score: number;
}

function tokenize(text: string): string[] {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

export function determineRouting(payload: ReportPayload): RoutingResult {
  const { lokasiKategori, ancaman, pembayaran, karcis } = payload;

  if (ancaman === "ya") {
    return {
      primary: "Kepolisian Setempat (Polsek/Polres / Call Center 110) + Perlindungan LPSK",
      shortName: "Kepolisian (110) & LPSK",
      isPolice: true,
      description:
        "Terdapat unsur pemaksaan keras, kekerasan, atau ancaman sehingga berpotensi memenuhi Pasal 482 UU 1/2023 (Pemerasan). Kasus dengan kekerasan/ancaman dapat langsung dilaporkan ke Kepolisian setempat.",
      tags: ["Pasal 482 KUHP Baru", "Ranah Pidana / Polisi", "Hak Perlindungan LPSK"],
      portalUrl: "https://www.lapor.go.id/",
    };
  }

  if (lokasiKategori === "area-pengelola") {
    return {
      primary: "Pengelola Lokasi / Keamanan Setempat & SP4N-LAPOR!",
      shortName: "Pengelola Lokasi & SP4N-LAPOR!",
      isPolice: false,
      description:
        "Bukan ranah pidana polisi. Kejadian di area parkir milik pengelola khusus (kampus, mal, stasiun, rumah sakit, kawasan wisata) diteruskan ke pengelola/keamanan setempat serta dicatat sebagai bahan advokasi papan tarif resmi.",
      tags: ["Wewenang Pengelola Lokasi", "Bukan Ranah Polisi", "Transparansi Tarif"],
      portalUrl: "https://www.lapor.go.id/",
    };
  }

  if (lokasiKategori === "layanan-publik") {
    return {
      primary: "SP4N-LAPOR! (lapor.go.id) & Ombudsman RI",
      shortName: "SP4N-LAPOR! & Ombudsman RI",
      isPolice: false,
      description:
        "Menyangkut penyelenggara layanan publik atau instansi pemerintah, sehingga diteruskan ke SP4N-LAPOR! dan Ombudsman RI (UU 25/2009) untuk penindakan administratif.",
      tags: ["UU 25/2009 Pelayanan Publik", "Ombudsman RI", "SP4N-LAPOR!"],
      portalUrl: "https://ombudsman.go.id/",
    };
  }

  const extraTag =
    pembayaran === "qris-pribadi"
      ? "Indikasi QRIS Pribadi"
      : karcis === "tidak-ada"
      ? "Tanpa Karcis Resmi"
      : "Tarif Tidak Sesuai";

  return {
    primary: "SP4N-LAPOR! (lapor.go.id) & Dishub / Satpol PP Daerah Setempat",
    shortName: "SP4N-LAPOR! & Dishub Daerah",
    isPolice: false,
    description:
      "Bukan ranah pidana polisi (karena tidak ada kekerasan/ancaman). Parkir tepi jalan umum, area ruko, warung, dan pasar merupakan ranah Perda Parkir yang ditindaklanjuti melalui SP4N-LAPOR! dan Dishub/Satpol PP daerah setempat.",
    tags: ["Perda Parkir (A5–A6)", extraTag, "Bukan Ranah Polisi"],
    portalUrl: "https://www.lapor.go.id/",
  };
}

export async function retrieveKnowledge(payload: ReportPayload): Promise<{ laws: ScoredChunk[]; solutions: ScoredChunk[] }> {
  const db = await getDb();
  const rows = await db.all<KnowledgeChunk>("SELECT * FROM knowledge_chunks");

  const queryText = [
    payload.lokasiDetail,
    payload.kronologi,
    payload.qrisRecipient || "",
    payload.lokasiKategori === "area-pengelola" ? "pengelola keamanan papan tarif" : "warung ruko pasar dishub perda parkir",
    payload.pembayaran === "qris-pribadi" ? "qris pribadi nama penerima rompi" : "",
    payload.karcis !== "ada-sesuai" ? "karcis tarif resmi perda" : "",
    payload.atribut === "rompi-saja" ? "rompi neon atribut resmi" : "",
    payload.ancaman === "ya" ? "ancaman kekerasan pemerasan polisi 482" : "tanpa ancaman tekanan halus",
  ].join(" ");

  const tokens = tokenize(queryText);

  const scored: ScoredChunk[] = rows.map((doc) => {
    let score = 0;
    const docText = `${doc.title} ${doc.summary}`.toLowerCase();
    for (const kw of doc.keywords.split(",")) {
      if (kw && queryText.toLowerCase().includes(kw)) {
        score += kw.includes(" ") ? 4 : 2.5;
      }
    }
    for (const t of tokens) {
      if (docText.includes(t)) score += 0.6;
    }

    if (doc.id === "A2" && payload.ancaman === "ya") score += 10;
    if (doc.id === "KL-QRIS" && (payload.pembayaran === "qris-pribadi" || payload.atribut === "rompi-saja")) score += 8;
    if (doc.id === "A5-A6" && payload.lokasiKategori !== "layanan-publik") score += 5;
    if (doc.id === "A4" && payload.lokasiKategori === "layanan-publik") score += 9;
    if (doc.id === "B5-B6-LAPOR") score += 4;
    if (doc.id === "B1-SAFETY") score += 3;
    if (doc.id === "B7-B11-ADVOKASI" && payload.lokasiKategori === "area-pengelola") score += 6;

    return {
      id: doc.id,
      category: doc.category,
      code: doc.code,
      title: doc.title,
      summary: doc.summary,
      score,
    };
  });

  return {
    laws: scored.filter((d) => d.category === "law").sort((a, b) => b.score - a.score).slice(0, 3),
    solutions: scored.filter((d) => d.category === "solution").sort((a, b) => b.score - a.score).slice(0, 3),
  };
}

export function buildLocalSummary(payload: ReportPayload, routing: RoutingResult): string {
  const nom = Number(payload.nominal || 0).toLocaleString("id-ID");
  const lines = [
    `Laporan di "${payload.lokasiDetail}" (${payload.vehicleType || "motor"}, nominal Rp${nom}) telah dicocokkan dengan basis pengetahuan peraturan antipungli.`,
  ];

  if (payload.ancaman === "ya") {
    lines.push(
      `• Indikasi Hukum: Adanya unsur pemaksaan/ancaman membuat kasus ini berpotensi memenuhi Pasal 482 UU 1/2023 (Pemerasan), sehingga dapat diteruskan ke Kepolisian setempat (Call Center 110).`
    );
  } else {
    lines.push(
      `• Indikasi Celah Aturan: Karena tanpa kekerasan/ancaman, kasus ini BUKAN ranah pidana polisi maupun UU Tipikor (hanya pejabat). Dasar yang relevan adalah UU 1/2022 (HKPD) & Perda Parkir daerah setempat (A5–A6) yang mewajibkan karcis dan tarif resmi.`
    );
  }

  if (payload.pembayaran === "qris-pribadi") {
    const namaQris = payload.qrisRecipient ? ` ("${payload.qrisRecipient}")` : "";
    lines.push(
      `• Perhatian QRIS: QRIS atas nama pribadi${namaQris} tidak menjamin retribusi masuk ke kas daerah. QRIS resmi seharusnya atas nama pemerintah daerah atau dinas terkait.`
    );
  } else if (payload.atribut === "rompi-saja") {
    lines.push(
      `• Perhatian Atribut: Rompi hijau neon saja mudah ditiru dan bukan jaminan resmi tanpa karcis serta papan petugas.`
    );
  }

  lines.push(
    `• Tujuan & Tindak Lanjut: Diarahkan ke ${routing.shortName}. Admin akan memverifikasi laporan dan menyiapkan format penerusan siap kirim ke kanal resmi, sementara identitas pelapor tetap dirahasiakan sesuai prinsip LPSK.`
  );
  return lines.join("\n\n");
}

export function buildForwardTemplate(payload: ReportPayload, routing: RoutingResult, code?: string): string {
  const nom = Number(payload.nominal || 0).toLocaleString("id-ID");
  return [
    `LAPORAN PENGADUAN PUNGLI PARKIR (${code || "DRAF"})`,
    `Tujuan Instansi: ${routing.primary}`,
    `Waktu Kejadian: ${payload.incidentDatetime || formatNow()}`,
    `Lokasi: ${payload.lokasiDetail} (${payload.lokasiKategori})`,
    `Kendaraan & Nominal: ${payload.vehicleType || "motor"} — Rp${nom}`,
    `Karcis Resmi: ${payload.karcis}`,
    `Metode Pembayaran: ${payload.pembayaran}${payload.qrisRecipient ? ` (Nama penerima QRIS: ${payload.qrisRecipient})` : ""}`,
    `Atribut Petugas: ${payload.atribut}`,
    `Unsur Kekerasan/Ancaman: ${payload.ancaman === "ya" ? "Ya (potensi Pasal 482 UU 1/2023)" : "Tidak (ranah Perda Parkir A5–A6)"}`,
    `Kronologi: ${payload.kronologi}`,
    `Identitas Pelapor: ${payload.isAnonymous ? "Dirahasiakan (Anonim — dilindungi prinsip LPSK)" : "Tersedia pada admin verifikator jika diperlukan instansi resmi"}`,
  ].join("\n");
}

export async function synthesizeWithGemini(
  apiKey: string,
  payload: ReportPayload,
  routing: RoutingResult,
  retrieved: { laws: ScoredChunk[]; solutions: ScoredChunk[] }
): Promise<string> {
  const contextDocs = [...retrieved.laws, ...retrieved.solutions]
    .map((d) => `[${d.code}] ${d.title}: ${d.summary}`)
    .join("\n");

  const systemInstruction =
    "Kamu adalah asisten edukasi antipungli LaporTarif untuk masyarakat umum di Indonesia. Jawab dalam Bahasa Indonesia yang ringkas, jelas, dan HANYA berdasarkan dokumen konteks yang diberikan. Jangan mengarang pasal. Jelaskan: (1) apakah ini ranah Perda/Dishub atau Pidana Polisi, (2) alasan tujuan pengiriman laporan, dan (3) langkah aman bagi pelapor.";

  const userPrompt = `Data Laporan:
- Lokasi: ${payload.lokasiDetail} (${payload.lokasiKategori})
- Kendaraan & Nominal: ${payload.vehicleType || "motor"} / Rp${payload.nominal}
- Karcis: ${payload.karcis}
- Pembayaran: ${payload.pembayaran} ${payload.qrisRecipient ? `(QRIS: ${payload.qrisRecipient})` : ""}
- Atribut: ${payload.atribut}
- Ancaman/Kekerasan: ${payload.ancaman}
- Kronologi: ${payload.kronologi}
- Tujuan Routing Disarankan: ${routing.primary}

Konteks Dokumen (RAG):
${contextDocs}

Buat ringkasan analisis singkat (maksimal 3 paragraf pendek).`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(process.env.GEMINI_MODEL || "gemini-2.5-flash")}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: "user", parts: [{ text: userPrompt }] }],
      generationConfig: { temperature: 0.2, maxOutputTokens: 350 },
    }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("Respons Gemini kosong");
  return text.trim();
}
