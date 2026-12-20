import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createClient, type Client, type ResultSet } from "@libsql/client";
import { put } from "@vercel/blob";

export const DATA_DIR = path.join(process.cwd(), "data");
export const UPLOADS_DIR = path.join(DATA_DIR, "uploads");

export interface KnowledgeChunk {
  id: string;
  category: "law" | "solution";
  code: string;
  title: string;
  summary: string;
  keywords: string;
}

export interface ReportRow {
  id: number;
  code: string;
  created_at: string;
  is_anonymous: number;
  reporter_name: string;
  reporter_role: string;
  reporter_nim: string;
  reporter_faculty: string;
  reporter_contact: string;
  incident_datetime: string;
  vehicle_type: string;
  lokasi_kategori: string;
  lokasi_detail: string;
  nominal: number;
  karcis: string;
  pembayaran: string;
  qris_recipient: string;
  atribut: string;
  ancaman: string;
  kronologi: string;
  photo_filename: string;
  rag_summary: string;
  status: string;
  destination: string;
  admin_note: string;
}

export function hashPassword(password: string, salt = crypto.randomBytes(16).toString("hex")): string {
  const derived = crypto.scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, expected] = String(stored).split(":");
  if (!salt || !expected) return false;
  const actual = crypto.scryptSync(password, salt, 32).toString("hex");
  return crypto.timingSafeEqual(Buffer.from(actual, "hex"), Buffer.from(expected, "hex"));
}

export function formatNow(): string {
  return new Date().toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const SEED_KB: KnowledgeChunk[] = [
  {
    id: "A1",
    category: "law",
    code: "A1 · UU Tipikor",
    title: "UU 31/1999 jo. UU 20/2001 tentang Pemberantasan Tindak Pidana Korupsi",
    summary:
      "Ancaman pidana berat (Pasal 12 e–g: 4–20 tahun penjara), tetapi hanya menjangkau pegawai negeri atau penyelenggara negara. Juru parkir liar non-pejabat berada di luar jangkauan UU ini, dan pembuktian transaksi tunai kecil sulit.",
    keywords: "tipikor,pejabat,pegawai negeri,penyelenggara negara,instansi,aparat,layanan publik,pns,pemerintah,korupsi,suap",
  },
  {
    id: "A2",
    category: "law",
    code: "A2 · KUHP Baru (Pemerasan)",
    title: "Pasal 482 UU 1/2023 (sebelumnya Pasal 368 KUHP) tentang Pemerasan",
    summary:
      "Menjangkau siapa pun (termasuk juru parkir liar) dengan ancaman penjara maksimal 9 tahun, tetapi mensyaratkan unsur kekerasan atau ancaman. Polisi pernah menegaskan bahwa tarif parkir berlebihan tanpa ancaman adalah ranah Dishub, bukan pidana.",
    keywords: "pemerasan,ancaman,kekerasan,paksa,memaksa,intimidasi,marah,bentak,polisi,pidana,kuhp,482,getok,tarif tinggi",
  },
  {
    id: "A3",
    category: "law",
    code: "A3 · Pencabutan Saber Pungli",
    title: "Perpres 49/2025 (mencabut Perpres 87/2016 tentang Satgas Saber Pungli)",
    summary:
      "Satgas Saber Pungli lintas lembaga telah dicabut pada Mei 2025 karena dinilai tidak efektif. Karena wadah khusus sudah tidak ada, peran warga, kampus, dan kanal aduan resmi seperti SP4N-LAPOR! dan Ombudsman menjadi sangat menentukan.",
    keywords: "saber pungli,satgas,perpres,dicabut,wadah,penegakan,tidak ada tindakan,lapor ke mana,bingung lapor",
  },
  {
    id: "A4",
    category: "law",
    code: "A4 · UU Pelayanan Publik",
    title: "UU 25/2009 tentang Pelayanan Publik & Jalur Ombudsman RI",
    summary:
      "Mengatur sanksi administratif bertingkat (teguran hingga pemberhentian) bagi penyelenggara layanan publik dan membuka jalur pengaduan ke Ombudsman RI bila instansi/atasan membiarkan pungutan liar.",
    keywords: "pelayanan publik,ombudsman,instansi,dinas,kelurahan,pemerintah,diam,biarkan,administratif,layanan",
  },
  {
    id: "A5-A6",
    category: "law",
    code: "A5–A6 · UU HKPD & Perda Parkir",
    title: "UU 1/2022 (HKPD) & Perda Perparkiran (Karcis & Retribusi Resmi)",
    summary:
      "Parkir tepi jalan adalah retribusi jasa umum dengan tarif resmi dan mewajibkan karcis serta penugasan petugas. Juru parkir liar tanpa karcis/penugasan dapat ditertibkan Dishub dan Satpol PP, meski sanksi perda relatif ringan dan berbeda tiap daerah.",
    keywords: "parkir,karcis,tarif,perda,retribusi,dishub,satpol pp,2000,dua ribu,liar,tanpa karcis,wdp,warung,tepi jalan,motor",
  },
  {
    id: "KL-QRIS",
    category: "law",
    code: "Kondisi Lapangan · Rompi & QRIS",
    title: "Rompi Neon & QRIS Belum Tentu Resmi (Cek Nama Penerima)",
    summary:
      "Rompi hijau neon mudah ditiru dan ditemukan praktik QRIS atas nama pribadi. Merujuk praktik Dishub Surabaya, warga perlu mengecek kecocokan nama penerima QRIS (harus atas nama pemerintah daerah/dinas, bukan perorangan), papan petugas, karcis, dan besar tarif.",
    keywords: "qris,rompi,neon,pribadi,scan,non-tunai,transfer,nama penerima,perorangan,atribut,seragam,resmi",
  },
  {
    id: "B1-SAFETY",
    category: "solution",
    code: "B1 · Cek Tarif & Protokol Keselamatan",
    title: "Pendataan Aman Tanpa Konfrontasi Langsung",
    summary:
      "Jangan berdebat atau berkonfrontasi sendirian di lokasi ramai. Cukup catat lokasi, nominal, ada tidaknya karcis, dan nama penerima QRIS. Bekerja berpasangan jika melakukan pendataan, dan hindari memotret wajah pelaku secara frontal.",
    keywords: "aman,konfrontasi,debat,takut,intimidasi,wdp,warung,catat,tarif,foto,bukti,keselamatan,parkir",
  },
  {
    id: "B4-CEK",
    category: "solution",
    code: "B4 · Cek Juru Parkir Resmi",
    title: "Tiga Hal yang Wajib Dicek Sebelum Membayar Parkir",
    summary:
      "1) Tanyakan karcis resmi dengan nominal tercetak; 2) Bandingkan tarif dengan ketentuan perda setempat; 3) Jika membayar via QRIS, pastikan nama penerima di layar ponsel adalah dinas/pemerintah daerah, bukan nama pribadi.",
    keywords: "cek,resmi,karcis,qris,rompi,papan,tarif,edukasi,bingung,bedakan,liar,pribadi",
  },
  {
    id: "B5-B6-LAPOR",
    category: "solution",
    code: "B5–B6 · Kanal Lapor & Hak Pelapor (LPSK)",
    title: "Pelaporan Terverifikasi ke SP4N-LAPOR! / Ombudsman & Perlindungan LPSK",
    summary:
      "Laporan yang masuk diverifikasi maksimal 2 admin (identitas dirahasiakan bila diminta) lalu diteruskan ke kanal resmi seperti SP4N-LAPOR! atau Ombudsman. Pelapor beriktikad baik berhak atas kerahasiaan identitas dan perlindungan LPSK.",
    keywords: "lapor,anonim,sp4n,ombudsman,lpsk,rahasia,identitas,perlindungan,aman,takut,status,tiket",
  },
  {
    id: "B7-B11-ADVOKASI",
    category: "solution",
    code: "B7 & B11 · Advokasi Kampus & Dishub",
    title: "Penerusan Rekap Anonim ke Pengelola Kampus, BEM, dan Dishub",
    summary:
      "Kumpulan laporan anonim (tanpa nama pelapor/foto wajah) direkap menjadi laporan ringkas 2 halaman untuk diserahkan ke Dishub/Kelurahan (B7) serta pengelola kampus Telkom University guna mengusulkan papan tarif & QR lapor resmi (B11).",
    keywords: "kampus,telkom,satpam,keamanan,bem,dishub,papan tarif,advokasi,rekap,wdp,bojongsoang,kelurahan",
  },
];

type SqlArg = string | number | null;

/**
 * Lapisan database tipis di atas libSQL.
 * - Di Vercel: pakai Turso (TURSO_DATABASE_URL + TURSO_AUTH_TOKEN).
 * - Di laptop/Tailscale tanpa env Turso: pakai file lokal data/laportarif.db seperti sebelumnya.
 */
export interface Db {
  get<T = Record<string, unknown>>(sql: string, ...args: SqlArg[]): Promise<T | undefined>;
  all<T = Record<string, unknown>>(sql: string, ...args: SqlArg[]): Promise<T[]>;
  run(sql: string, ...args: SqlArg[]): Promise<void>;
}

function toPlain(rs: ResultSet): Record<string, unknown>[] {
  return rs.rows.map((row) => Object.fromEntries(rs.columns.map((col, i) => [col, row[i]])));
}

function createLibsqlClient(): Client {
  const url = process.env.TURSO_DATABASE_URL;
  if (url) {
    return createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
  }
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  return createClient({ url: "file:" + path.join(DATA_DIR, "laportarif.db").replace(/\\/g, "/") });
}

function wrap(client: Client): Db {
  return {
    async get<T>(sql: string, ...args: SqlArg[]) {
      const rs = await client.execute({ sql, args });
      return toPlain(rs)[0] as T | undefined;
    },
    async all<T>(sql: string, ...args: SqlArg[]) {
      const rs = await client.execute({ sql, args });
      return toPlain(rs) as T[];
    },
    async run(sql: string, ...args: SqlArg[]) {
      await client.execute({ sql, args });
    },
  };
}

async function initDb(client: Client): Promise<Db> {
  const db = wrap(client);
  if (!process.env.TURSO_DATABASE_URL) {
    await client.execute("PRAGMA journal_mode = WAL;");
  }
  await client.execute("PRAGMA foreign_keys = ON;");

  await client.executeMultiple(`
    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS knowledge_chunks (
      id TEXT PRIMARY KEY,
      category TEXT NOT NULL CHECK (category IN ('law', 'solution')),
      code TEXT NOT NULL,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      keywords TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      created_at TEXT NOT NULL,
      is_anonymous INTEGER NOT NULL DEFAULT 1,
      reporter_name TEXT DEFAULT '',
      reporter_role TEXT DEFAULT '',
      reporter_nim TEXT DEFAULT '',
      reporter_faculty TEXT DEFAULT '',
      reporter_contact TEXT DEFAULT '',
      incident_datetime TEXT DEFAULT '',
      vehicle_type TEXT DEFAULT 'motor',
      lokasi_kategori TEXT NOT NULL,
      lokasi_detail TEXT NOT NULL,
      nominal INTEGER NOT NULL DEFAULT 0,
      karcis TEXT NOT NULL,
      pembayaran TEXT NOT NULL,
      qris_recipient TEXT DEFAULT '',
      atribut TEXT NOT NULL,
      ancaman TEXT NOT NULL,
      kronologi TEXT NOT NULL,
      photo_filename TEXT DEFAULT '',
      rag_summary TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Diterima',
      destination TEXT NOT NULL,
      admin_note TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS report_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      report_code TEXT NOT NULL,
      status TEXT NOT NULL,
      destination TEXT NOT NULL,
      note TEXT NOT NULL,
      updated_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (report_code) REFERENCES reports(code) ON DELETE CASCADE
    );
  `);

  const adminCount = Number((await db.get<{ c: number }>("SELECT COUNT(*) AS c FROM admins"))?.c ?? 0);
  if (adminCount === 0) {
    const now = formatNow();
    await client.batch(
      [
        {
          sql: "INSERT OR IGNORE INTO admins (username, display_name, password_hash, created_at) VALUES (?, ?, ?, ?)",
          args: ["admin1", "Admin 1 (Tim Riset)", hashPassword(process.env.ADMIN1_PASS || "telkom2026"), now],
        },
        {
          sql: "INSERT OR IGNORE INTO admins (username, display_name, password_hash, created_at) VALUES (?, ?, ?, ?)",
          args: ["admin2", "Admin 2 (BEM / Advokasi)", hashPassword(process.env.ADMIN2_PASS || "telkom2026"), now],
        },
      ],
      "write"
    );
  }

  await client.batch(
    SEED_KB.map((item) => ({
      sql: `
        INSERT INTO knowledge_chunks (id, category, code, title, summary, keywords)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          category=excluded.category, code=excluded.code, title=excluded.title,
          summary=excluded.summary, keywords=excluded.keywords
      `,
      args: [item.id, item.category, item.code, item.title, item.summary, item.keywords],
    })),
    "write"
  );

  const reportCount = Number((await db.get<{ c: number }>("SELECT COUNT(*) AS c FROM reports"))?.c ?? 0);
  if (reportCount === 0) {
    const insertReport = `
      INSERT OR IGNORE INTO reports (
        code, created_at, is_anonymous, reporter_name, reporter_role, reporter_nim, reporter_faculty, reporter_contact,
        incident_datetime, vehicle_type, lokasi_kategori, lokasi_detail, nominal, karcis, pembayaran, qris_recipient,
        atribut, ancaman, kronologi, photo_filename, rag_summary, status, destination, admin_note
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const insertLog = `
      INSERT INTO report_logs (report_code, status, destination, note, updated_by, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `;

    await client.batch(
      [
        {
          sql: insertReport,
          args: [
            "LP-2026-001", "10 Des 2026, 18:15", 1, "", "Warga Umum / Pengunjung", "", "Bandung", "",
            "2026-12-10 17:45", "motor", "luar-kampus", "Area ruko & warung makan tepi jalan, Bandung", 2000,
            "tidak-ada", "tunai", "", "tanpa-atribut", "tidak",
            "Selesai makan sore di warung tepi jalan, langsung ditagih Rp2.000 tanpa diberi karcis dan petugas tidak memakai kartu identitas resmi.",
            "", "Masuk ranah Perda Parkir (A5–A6) karena tidak ada unsur kekerasan/ancaman.",
            "Diteruskan", "SP4N-LAPOR! & Dishub Daerah",
            "Laporan sudah diverifikasi dan dimasukkan ke rekap anonim untuk diteruskan ke SP4N-LAPOR! serta Dishub daerah setempat.",
          ],
        },
        { sql: insertLog, args: ["LP-2026-001", "Diterima", "SP4N-LAPOR! & Dishub Daerah", "Laporan masuk secara anonim.", "Sistem", "10 Des 2026, 18:15"] },
        { sql: insertLog, args: ["LP-2026-001", "Diteruskan", "SP4N-LAPOR! & Dishub Daerah", "Dimasukkan ke rekap advokasi untuk SP4N-LAPOR! & Dishub daerah setempat.", "admin1", "11 Des 2026, 08:10"] },
        {
          sql: insertReport,
          args: [
            "LP-2026-002", "11 Des 2026, 09:40", 0, "Pelapor Demo (Dirahasiakan)", "Warga Umum / Pengunjung",
            "", "Surabaya", "0812-xxxx-xxxx",
            "2026-12-11 09:15", "motor", "luar-kampus", "Deretan ruko pertokoan tepi jalan, Surabaya", 2000,
            "tidak-ada", "qris-pribadi", "Nama Perorangan (bukan dinas)", "rompi-saja", "tidak",
            "Juru parkir memakai rompi hijau neon dan menawarkan QRIS di dada, namun saat di-scan nama penerimanya adalah nama perorangan, bukan dinas/pemda.",
            "", "Indikasi QRIS pribadi & tanpa karcis resmi. Masuk ranah Perda Parkir (A5–A6).",
            "Diverifikasi Admin", "SP4N-LAPOR! & Dishub Daerah",
            "Sedang diverifikasi oleh admin sebelum diteruskan ke kanal resmi.",
          ],
        },
        { sql: insertLog, args: ["LP-2026-002", "Diterima", "SP4N-LAPOR! & Dishub Daerah", "Laporan masuk dengan identitas terverifikasi (privat).", "Sistem", "11 Des 2026, 09:40"] },
        { sql: insertLog, args: ["LP-2026-002", "Diverifikasi Admin", "SP4N-LAPOR! & Dishub Daerah", "Bukti QRIS pribadi sedang dicocokkan sebelum penerusan.", "admin2", "11 Des 2026, 10:05"] },
      ],
      "write"
    );
  }

  return db;
}

let dbPromise: Promise<Db> | null = null;

export function getDb(): Promise<Db> {
  if (!dbPromise) {
    dbPromise = initDb(createLibsqlClient()).catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
}

/** true bila foto disimpan di Vercel Blob (private), false bila di folder data/uploads lokal. */
export const useBlobStorage = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);

export async function saveBase64Photo(dataUrl: string | undefined, ticketCode: string): Promise<string> {
  if (!dataUrl || typeof dataUrl !== "string") return "";
  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return "";
  const ext = match[1] === "jpeg" ? "jpg" : match[1];
  const buf = Buffer.from(match[2], "base64");
  if (buf.length > 5 * 1024 * 1024) return "";
  const safeName = `${ticketCode.replace(/[^A-Z0-9-]/gi, "")}_${Date.now()}.${ext}`;

  if (useBlobStorage()) {
    const contentType = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
    const blob = await put(safeName, buf, { access: "private", addRandomSuffix: true, contentType });
    return blob.pathname;
  }

  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  fs.writeFileSync(path.join(UPLOADS_DIR, safeName), buf);
  return safeName;
}
