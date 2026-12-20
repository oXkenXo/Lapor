"use client";

import React, { useEffect, useRef, useState } from "react";
import BrandLogo from "./BrandLogo";
import {
  Upload,
  Copy,
  Check,
  ExternalLink,
  Trash2,
  ArrowUpRight,
  Shield,
  FilePlus2,
  Search,
  BookOpen,
} from "lucide-react";

type TabId = "lapor" | "lacak" | "panduan";

interface ScoredChunk {
  id: string;
  category: "law" | "solution";
  code: string;
  title: string;
  summary: string;
  score: number;
}

interface RoutingResult {
  primary: string;
  shortName: string;
  isPolice: boolean;
  description: string;
  tags: string[];
  portalUrl: string;
}

interface AnalysisResponse {
  code?: string;
  createdAt?: string;
  routing: RoutingResult;
  retrieved: { laws: ScoredChunk[]; solutions: ScoredChunk[] };
  summary: string;
  usedGemini?: boolean;
  forwardTemplate: string;
}

interface TrackedReport {
  code: string;
  created_at: string;
  lokasi_detail: string;
  nominal: number;
  status: string;
  destination: string;
  admin_note: string;
  incident_datetime: string;
  vehicle_type: string;
}

interface ReportLog {
  status: string;
  destination: string;
  note: string;
  created_at: string;
}

const STATUS_STEPS = ["Diterima", "Diverifikasi Admin", "Diteruskan", "Ditanggapi"];

const ROUTING_GUIDE = [
  {
    kondisi: "Tepi jalan umum, ruko, warung, pasar (tanpa ancaman)",
    instansi: "SP4N-LAPOR! & Dishub / Satpol PP Daerah",
    dasar: "UU 1/2022 HKPD & Perda Parkir",
    urgent: false,
  },
  {
    kondisi: "Area pengelola khusus (mal, stasiun, kampus, RS, wisata)",
    instansi: "Pengelola Lokasi / Keamanan Setempat",
    dasar: "Tata kelola pengelola & transparansi tarif",
    urgent: false,
  },
  {
    kondisi: "Pemaksaan keras, kekerasan, atau ancaman fisik",
    instansi: "Kepolisian Setempat (110) + LPSK",
    dasar: "Pasal 482 UU 1/2023 (Pemerasan)",
    urgent: true,
  },
  {
    kondisi: "Layanan publik / instansi pemerintah yang membiarkan",
    instansi: "Ombudsman RI & SP4N-LAPOR!",
    dasar: "UU 25/2009 tentang Pelayanan Publik",
    urgent: false,
  },
];

function getLocalIsoNow(): string {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 16);
}

export default function LaporTarifApp() {
  const [activeTab, setActiveTab] = useState<TabId>("lapor");
  const ragResultRef = useRef<HTMLDivElement | null>(null);

  // Identity
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [reporterName, setReporterName] = useState("");
  const [reporterRole, setReporterRole] = useState("Warga Umum / Pengunjung");
  const [reporterNim, setReporterNim] = useState("");
  const [reporterCity, setReporterCity] = useState("");
  const [reporterContact, setReporterContact] = useState("");

  // Incident
  const [incidentDatetime, setIncidentDatetime] = useState("");
  const [vehicleType, setVehicleType] = useState("motor");
  const [lokasiKategori, setLokasiKategori] = useState("luar-kampus");
  const [lokasiDetail, setLokasiDetail] = useState("");
  const [nominal, setNominal] = useState("2000");
  const [karcis, setKarcis] = useState("tidak-ada");
  const [pembayaran, setPembayaran] = useState("tunai");
  const [qrisRecipient, setQrisRecipient] = useState("");
  const [atribut, setAtribut] = useState("tanpa-atribut");
  const [ancaman, setAncaman] = useState("tidak");
  const [kronologi, setKronologi] = useState("");
  const [photoDataUrl, setPhotoDataUrl] = useState("");
  const [photoLabel, setPhotoLabel] = useState("");

  // RAG Output
  const [loadingRag, setLoadingRag] = useState(false);
  const [ragError, setRagError] = useState("");
  const [ragResult, setRagResult] = useState<AnalysisResponse | null>(null);
  const [copiedTicket, setCopiedTicket] = useState(false);
  const [copiedForward, setCopiedForward] = useState(false);

  // Track
  const [trackCode, setTrackCode] = useState("");
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackNotFound, setTrackNotFound] = useState(false);
  const [tracked, setTracked] = useState<{ report: TrackedReport; logs: ReportLog[] } | null>(null);

  useEffect(() => {
    setIncidentDatetime(getLocalIsoNow());
  }, []);

  function switchTab(next: TabId) {
    setActiveTab(next);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  async function submitOrAnalyze(shouldSave: boolean, override?: Partial<Record<string, unknown>>) {
    setRagError("");
    const loc = String(override?.lokasiDetail ?? lokasiDetail).trim();
    const kron = String(override?.kronologi ?? kronologi).trim();
    if (!loc || !kron) {
      setRagError("Lengkapi lokasi kejadian dan kronologi singkat terlebih dahulu.");
      return;
    }

    setLoadingRag(true);
    try {
      const payload = {
        isAnonymous: override?.isAnonymous ?? isAnonymous,
        reporterName: override?.reporterName ?? reporterName,
        reporterRole: override?.reporterRole ?? reporterRole,
        reporterNim: override?.reporterNim ?? reporterNim,
        reporterFaculty: override?.reporterFaculty ?? reporterCity,
        reporterContact: override?.reporterContact ?? reporterContact,
        incidentDatetime: (incidentDatetime || getLocalIsoNow()).replace("T", " "),
        vehicleType: override?.vehicleType ?? vehicleType,
        lokasiKategori: override?.lokasiKategori ?? lokasiKategori,
        lokasiDetail: loc,
        nominal: Number(override?.nominal ?? nominal ?? 0),
        karcis: override?.karcis ?? karcis,
        pembayaran: override?.pembayaran ?? pembayaran,
        qrisRecipient: override?.qrisRecipient ?? qrisRecipient,
        atribut: override?.atribut ?? atribut,
        ancaman: override?.ancaman ?? ancaman,
        kronologi: kron,
        photoDataUrl: shouldSave ? photoDataUrl : "",
      };

      const res = await fetch(shouldSave ? "/api/reports" : "/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Permintaan gagal");
      setRagResult(data as AnalysisResponse);

      // Di layar mobile (<1024px), otomatis scroll ke hasil analisis agar langsung terlihat
      if (typeof window !== "undefined" && window.innerWidth < 1024) {
        setTimeout(() => {
          ragResultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 80);
      }
    } catch (err) {
      setRagError(err instanceof Error ? err.message : "Gagal terhubung ke server.");
    } finally {
      setLoadingRag(false);
    }
  }

  function applySample(kind: "ruko" | "qris" | "ancaman") {
    if (kind === "ruko") {
      setLokasiKategori("luar-kampus");
      setLokasiDetail("Deretan ruko & warung makan tepi jalan, Bandung");
      setNominal("2000");
      setKarcis("tidak-ada");
      setPembayaran("tunai");
      setQrisRecipient("");
      setAtribut("tanpa-atribut");
      setAncaman("tidak");
      const k =
        "Selesai makan siang di warung tepi jalan, petugas parkir menagih Rp2.000 tanpa karcis resmi dan tanpa tanda pengenal. Saya bayar agar tidak terjadi keributan.";
      setKronologi(k);
      submitOrAnalyze(false, {
        lokasiKategori: "luar-kampus",
        lokasiDetail: "Deretan ruko & warung makan tepi jalan, Bandung",
        nominal: 2000,
        karcis: "tidak-ada",
        pembayaran: "tunai",
        qrisRecipient: "",
        atribut: "tanpa-atribut",
        ancaman: "tidak",
        kronologi: k,
      });
    } else if (kind === "qris") {
      setLokasiKategori("luar-kampus");
      setLokasiDetail("Area pertokoan tepi jalan, Surabaya");
      setNominal("2000");
      setKarcis("tidak-ada");
      setPembayaran("qris-pribadi");
      setQrisRecipient("Nama Perorangan (bukan dinas)");
      setAtribut("rompi-saja");
      setAncaman("tidak");
      const k =
        "Juru parkir memakai rompi hijau neon dan meminta scan QRIS di dada. Saat dipindai, nama penerima yang muncul adalah nama perorangan, bukan pemerintah daerah atau dinas.";
      setKronologi(k);
      submitOrAnalyze(false, {
        lokasiKategori: "luar-kampus",
        lokasiDetail: "Area pertokoan tepi jalan, Surabaya",
        nominal: 2000,
        karcis: "tidak-ada",
        pembayaran: "qris-pribadi",
        qrisRecipient: "Nama Perorangan (bukan dinas)",
        atribut: "rompi-saja",
        ancaman: "tidak",
        kronologi: k,
      });
    } else {
      setLokasiKategori("luar-kampus");
      setLokasiDetail("Kawasan kuliner & wisata malam, Yogyakarta");
      setNominal("20000");
      setKarcis("tidak-sesuai");
      setPembayaran("tunai");
      setQrisRecipient("");
      setAtribut("tanpa-atribut");
      setAncaman("ya");
      const k =
        "Sudah diberikan karcis Rp5.000 saat masuk, tetapi belum dua jam dipaksa membayar Rp20.000 dengan nada tinggi dan mengancam tidak boleh keluar bila tidak membayar.";
      setKronologi(k);
      submitOrAnalyze(false, {
        lokasiKategori: "luar-kampus",
        lokasiDetail: "Kawasan kuliner & wisata malam, Yogyakarta",
        nominal: 20000,
        karcis: "tidak-sesuai",
        pembayaran: "tunai",
        qrisRecipient: "",
        atribut: "tanpa-atribut",
        ancaman: "ya",
        kronologi: k,
      });
    }
  }

  function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setRagError("Ukuran foto melebihi batas 5 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const original = String(reader.result || "");
      // Perkecil foto (maks. 1600 px, JPEG) agar muat di batas request server (Vercel ±4,5 MB).
      const compressed = await compressImage(original).catch(() => original);
      const kb = Math.round((compressed.length * 3) / 4 / 1024);
      setPhotoDataUrl(compressed);
      setPhotoLabel(`${file.name} (${kb} KB)`);
    };
    reader.readAsDataURL(file);
  }

  function compressImage(dataUrl: string, maxSide = 1600, quality = 0.82): Promise<string> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("canvas"));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const out = canvas.toDataURL("image/jpeg", quality);
        resolve(out.length < dataUrl.length ? out : dataUrl);
      };
      img.onerror = reject;
      img.src = dataUrl;
    });
  }

  async function lookupTicket(codeToFind: string) {
    const clean = codeToFind.trim().toUpperCase();
    if (!clean) return;
    setTrackCode(clean);
    setTrackLoading(true);
    setTrackNotFound(false);
    try {
      const res = await fetch(`/api/reports/${encodeURIComponent(clean)}`);
      if (!res.ok) {
        setTracked(null);
        setTrackNotFound(true);
        return;
      }
      setTracked(await res.json());
    } catch {
      setTracked(null);
      setTrackNotFound(true);
    } finally {
      setTrackLoading(false);
    }
  }

  // 16px (text-base) di mobile mencegah auto-zoom iOS Safari, min-h 44px agar nyaman disentuh
  const inputClass =
    "w-full min-h-[44px] border border-neutral-300 bg-white px-3 py-2.5 text-base sm:text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none transition-colors rounded-none";
  const labelClass = "block text-xs font-medium text-neutral-700 mb-1.5";

  const navItems = [
    { id: "lapor" as TabId, label: "Buat Laporan", shortLabel: "Lapor", icon: FilePlus2 },
    { id: "lacak" as TabId, label: "Lacak Tiket", shortLabel: "Lacak", icon: Search },
    { id: "panduan" as TabId, label: "Panduan Resmi", shortLabel: "Panduan", icon: BookOpen },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-neutral-900 overflow-x-hidden">
      {/* TOP HEADER */}
      <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-8 sm:py-4">
          <button
            type="button"
            onClick={() => switchTab("lapor")}
            className="text-left cursor-pointer"
          >
            <BrandLogo />
          </button>

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-6" aria-label="Navigasi utama">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchTab(item.id)}
                  className={`relative py-1 text-sm font-medium transition-colors cursor-pointer ${
                    active ? "text-neutral-950" : "text-neutral-500 hover:text-neutral-900"
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-teal-700" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Mobile subtle subtitle */}
          <span className="md:hidden text-xs text-neutral-500 font-medium">
            {navItems.find((n) => n.id === activeTab)?.label}
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-24 sm:px-8 sm:pt-10 md:pb-12">
        {/* TAB 1: BUAT LAPORAN */}
        {activeTab === "lapor" && (
          <div className="space-y-6 sm:space-y-10">
            <div className="max-w-2xl space-y-2">
              <h1 className="text-2xl font-bold tracking-tight text-neutral-950 sm:text-4xl leading-tight">
                Catat pungli parkir, ketahui aturan &amp; jalur lapornya.
              </h1>
              <p className="text-sm sm:text-base text-neutral-600 leading-relaxed">
                Laporkan kejadian pungutan liar parkir di seluruh Indonesia secara anonim maupun terverifikasi. Sistem mencocokkan kronologi dengan peraturan yang berlaku dan mengarahkan ke instansi yang tepat.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:gap-10 lg:grid-cols-12 items-start">
              {/* LEFT: FORM */}
              <section className="lg:col-span-7 border border-neutral-200 bg-white p-4 sm:p-8">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    submitOrAnalyze(true);
                  }}
                  className="space-y-7"
                >
                  {/* Protokol keselamatan */}
                  <div className="flex items-start gap-2.5 border-l-2 border-teal-700 bg-neutral-50 px-3.5 py-3 text-xs text-neutral-700 leading-relaxed">
                    <Shield className="h-4 w-4 shrink-0 text-teal-700 mt-0.5" />
                    <p>
                      Utamakan keselamatan di lapangan. Jangan berdebat atau memotret wajah petugas secara frontal. Bukti foto dan identitas pelapor disimpan privat.
                    </p>
                  </div>

                  {/* Bagian 1: Privasi & Identitas */}
                  <div className="space-y-4">
                    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between border-b border-neutral-200 pb-3">
                      <h2 className="text-sm font-semibold text-neutral-950">Identitas pelapor</h2>
                      <div className="grid grid-cols-2 sm:inline-flex border border-neutral-200 bg-neutral-50 p-0.5 text-xs">
                        <button
                          type="button"
                          onClick={() => setIsAnonymous(true)}
                          className={`min-h-[36px] px-3 py-1.5 font-medium transition cursor-pointer ${
                            isAnonymous ? "bg-neutral-900 text-white" : "text-neutral-600 hover:text-neutral-900"
                          }`}
                        >
                          Anonim
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsAnonymous(false)}
                          className={`min-h-[36px] px-3 py-1.5 font-medium transition cursor-pointer ${
                            !isAnonymous ? "bg-neutral-900 text-white" : "text-neutral-600 hover:text-neutral-900"
                          }`}
                        >
                          Sertakan Identitas
                        </button>
                      </div>
                    </div>

                    {isAnonymous ? (
                      <p className="text-xs text-neutral-500 leading-relaxed">
                        Mode anonim aktif. Tidak ada nama atau kontak yang disimpan. Identitas pelapor beriktikad baik dilindungi oleh prinsip kerahasiaan LPSK.
                      </p>
                    ) : (
                      <div className="space-y-3.5">
                        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                          <div>
                            <label className={labelClass}>Nama lengkap</label>
                            <input
                              type="text"
                              className={inputClass}
                              value={reporterName}
                              onChange={(e) => setReporterName(e.target.value)}
                              placeholder="Nama lengkap pelapor"
                            />
                          </div>
                          <div>
                            <label className={labelClass}>Peran pelapor</label>
                            <select
                              className={inputClass}
                              value={reporterRole}
                              onChange={(e) => setReporterRole(e.target.value)}
                            >
                              <option value="Warga Umum / Pengunjung">Warga Umum / Pengunjung</option>
                              <option value="Mahasiswa / Pelajar">Mahasiswa / Pelajar</option>
                              <option value="Pekerja / Pengendara">Pekerja / Pengendara</option>
                              <option value="Pelaku UMKM / Pedagang">Pelaku UMKM / Pedagang</option>
                            </select>
                          </div>
                        </div>
                        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                          <div>
                            <label className={labelClass}>Kota / Kabupaten</label>
                            <input
                              type="text"
                              className={inputClass}
                              value={reporterCity}
                              onChange={(e) => setReporterCity(e.target.value)}
                              placeholder="Contoh: Bandung"
                            />
                          </div>
                          <div>
                            <label className={labelClass}>No. Identitas (opsional)</label>
                            <input
                              type="text"
                              className={inputClass}
                              value={reporterNim}
                              onChange={(e) => setReporterNim(e.target.value)}
                              placeholder="Opsional"
                            />
                          </div>
                          <div>
                            <label className={labelClass}>WhatsApp / Email (privat)</label>
                            <input
                              type="text"
                              className={inputClass}
                              value={reporterContact}
                              onChange={(e) => setReporterContact(e.target.value)}
                              placeholder="Untuk info tindak lanjut"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Bagian 2: Detail Kejadian */}
                  <div className="space-y-3.5">
                    <h2 className="border-b border-neutral-200 pb-3 text-sm font-semibold text-neutral-950">
                      Detail kejadian
                    </h2>

                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                      <div>
                        <label className={labelClass}>Waktu kejadian</label>
                        <input
                          type="datetime-local"
                          className={inputClass}
                          value={incidentDatetime}
                          onChange={(e) => setIncidentDatetime(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className={labelClass}>Jenis kendaraan</label>
                        <select
                          className={inputClass}
                          value={vehicleType}
                          onChange={(e) => setVehicleType(e.target.value)}
                        >
                          <option value="motor">Sepeda motor</option>
                          <option value="mobil">Mobil</option>
                          <option value="lainnya">Lainnya / Non-kendaraan</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                      <div>
                        <label className={labelClass}>Kategori lokasi</label>
                        <select
                          className={inputClass}
                          value={lokasiKategori}
                          onChange={(e) => setLokasiKategori(e.target.value)}
                        >
                          <option value="luar-kampus">Tepi jalan umum, ruko, warung, pasar, wisata</option>
                          <option value="area-pengelola">Area pengelola khusus (mal, stasiun, kampus, RS)</option>
                          <option value="layanan-publik">Layanan publik / instansi pemerintah</option>
                        </select>
                      </div>
                      <div>
                        <label className={labelClass}>Lokasi &amp; kota (tanpa nama orang)</label>
                        <input
                          type="text"
                          required
                          className={inputClass}
                          value={lokasiDetail}
                          onChange={(e) => setLokasiDetail(e.target.value)}
                          placeholder="Contoh: Area pertokoan Jl. Braga, Bandung"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                      <div>
                        <label className={labelClass}>Nominal ditagih (Rp)</label>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          step={500}
                          className={`${inputClass} font-mono`}
                          value={nominal}
                          onChange={(e) => setNominal(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className={labelClass}>Karcis resmi</label>
                        <select className={inputClass} value={karcis} onChange={(e) => setKarcis(e.target.value)}>
                          <option value="tidak-ada">Tidak diberi karcis</option>
                          <option value="tidak-sesuai">Ada karcis, tarif tidak sesuai</option>
                          <option value="ada-sesuai">Ada karcis resmi</option>
                        </select>
                      </div>
                      <div>
                        <label className={labelClass}>Metode pembayaran</label>
                        <select
                          className={inputClass}
                          value={pembayaran}
                          onChange={(e) => setPembayaran(e.target.value)}
                        >
                          <option value="tunai">Tunai</option>
                          <option value="qris-pribadi">QRIS atas nama pribadi</option>
                          <option value="qris-dinas">QRIS atas nama dinas/pemda</option>
                        </select>
                      </div>
                    </div>

                    {pembayaran.startsWith("qris") && (
                      <div>
                        <label className={labelClass}>Nama penerima QRIS di layar ponsel (opsional)</label>
                        <input
                          type="text"
                          className={inputClass}
                          value={qrisRecipient}
                          onChange={(e) => setQrisRecipient(e.target.value)}
                          placeholder="Tuliskan nama yang muncul saat scan QRIS"
                        />
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                      <div>
                        <label className={labelClass}>Atribut petugas</label>
                        <select className={inputClass} value={atribut} onChange={(e) => setAtribut(e.target.value)}>
                          <option value="tanpa-atribut">Tanpa rompi / tanpa kartu identitas</option>
                          <option value="rompi-saja">Rompi neon saja, tanpa papan/ID resmi</option>
                          <option value="lengkap">Rompi, ID resmi, dan papan petugas</option>
                        </select>
                      </div>
                      <div>
                        <label className={labelClass}>Ada kekerasan atau ancaman?</label>
                        <select className={inputClass} value={ancaman} onChange={(e) => setAncaman(e.target.value)}>
                          <option value="tidak">Tidak ada (ditagih biasa / tekanan halus)</option>
                          <option value="ya">Ya, ada pemaksaan keras atau ancaman</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className={labelClass}>Kronologi kejadian</label>
                      <textarea
                        rows={4}
                        required
                        className={inputClass}
                        value={kronologi}
                        onChange={(e) => setKronologi(e.target.value)}
                        placeholder="Jelaskan singkat apa yang terjadi, tarif yang diminta, dan kondisi di lokasi..."
                      />
                    </div>

                    <div>
                      <label className={labelClass}>Bukti foto (opsional, disimpan privat)</label>
                      {!photoDataUrl ? (
                        <label className="flex cursor-pointer flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border border-dashed border-neutral-300 bg-neutral-50 px-4 py-4 text-xs text-neutral-600 hover:border-neutral-500 transition">
                          <span className="inline-flex items-center gap-2 font-medium text-neutral-800">
                            <Upload className="h-4 w-4 shrink-0 text-neutral-500" />
                            Unggah foto karcis, layar QRIS, atau situasi (maks. 5 MB)
                          </span>
                          <span className="text-teal-700 font-medium sm:text-neutral-500">Pilih foto</span>
                          <input type="file" accept="image/*" className="hidden" onChange={handlePhotoChange} />
                        </label>
                      ) : (
                        <div className="flex items-center justify-between gap-3 border border-neutral-200 bg-neutral-50 p-3">
                          <div className="flex items-center gap-3 min-w-0">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={photoDataUrl} alt="Pratinjau bukti" className="h-12 w-12 shrink-0 object-cover border border-neutral-200" />
                            <span className="text-xs text-neutral-700 truncate">{photoLabel}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setPhotoDataUrl("");
                              setPhotoLabel("");
                            }}
                            className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700 cursor-pointer py-1 px-2"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Hapus
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {ragError && (
                    <p className="border-l-2 border-red-600 bg-red-50 px-3 py-2.5 text-xs text-red-700">
                      {ragError}
                    </p>
                  )}

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-2">
                    <button
                      type="submit"
                      disabled={loadingRag}
                      className="min-h-[46px] bg-neutral-950 px-5 py-2.5 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-60 transition cursor-pointer"
                    >
                      {loadingRag ? "Memproses..." : "Kirim Laporan & Analisis"}
                    </button>
                    <button
                      type="button"
                      disabled={loadingRag}
                      onClick={() => submitOrAnalyze(false)}
                      className="min-h-[46px] border border-neutral-300 bg-white px-4 py-2.5 text-sm font-medium text-neutral-800 hover:bg-neutral-50 transition cursor-pointer"
                    >
                      Cek Aturan Saja
                    </button>
                  </div>
                </form>
              </section>

              {/* RIGHT: LEGAL & ROUTING BRIEF */}
              <aside ref={ragResultRef} className="lg:col-span-5 lg:sticky lg:top-24 space-y-6 scroll-mt-20">
                {!ragResult ? (
                  <div className="border border-neutral-200 bg-white p-5 sm:p-6 space-y-5">
                    <div>
                      <h2 className="text-sm font-semibold text-neutral-950">
                        Analisis peraturan &amp; instansi tujuan
                      </h2>
                      <p className="mt-1.5 text-xs text-neutral-600 leading-relaxed">
                        Setelah formulir dikirim, sistem memetakan apakah kejadian termasuk ranah Perda Parkir (Dishub/Satpol PP), pengelola lokasi, Ombudsman, atau pidana pemerasan (Kepolisian).
                      </p>
                    </div>

                    <div className="border-t border-neutral-200 pt-4 space-y-2.5">
                      <span className="block text-xs font-medium text-neutral-500">
                        Atau uji langsung dengan simulasi kasus:
                      </span>
                      <div className="flex flex-col gap-2">
                        {[
                          { key: "ruko" as const, label: "Parkir warung/ruko Rp2.000 tanpa karcis" },
                          { key: "qris" as const, label: "Rompi neon & QRIS atas nama pribadi" },
                          { key: "ancaman" as const, label: "Tarif getok Rp20.000 disertai ancaman" },
                        ].map((s) => (
                          <button
                            key={s.key}
                            type="button"
                            onClick={() => applySample(s.key)}
                            className="flex min-h-[44px] items-center justify-between gap-2 border border-neutral-200 px-3.5 py-2.5 text-left text-xs font-medium text-neutral-800 hover:border-neutral-900 transition cursor-pointer"
                          >
                            <span>{s.label}</span>
                            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="border border-neutral-200 bg-white divide-y divide-neutral-200">
                    {ragResult.code && (
                      <div className="flex flex-wrap items-center justify-between gap-3 bg-teal-50/70 px-5 py-4">
                        <div>
                          <span className="block text-[11px] font-medium text-teal-800">
                            Laporan tersimpan
                          </span>
                          <div className="mt-0.5 flex items-center gap-2">
                            <strong className="font-mono text-base text-neutral-950">{ragResult.code}</strong>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(ragResult.code || "");
                                setCopiedTicket(true);
                                setTimeout(() => setCopiedTicket(false), 1500);
                              }}
                              className="inline-flex items-center gap-1 text-xs font-medium text-teal-800 underline cursor-pointer py-1"
                            >
                              {copiedTicket ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                              {copiedTicket ? "Tersalin" : "Salin"}
                            </button>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            switchTab("lacak");
                            lookupTicket(ragResult.code || "");
                          }}
                          className="min-h-[38px] border border-neutral-900 bg-neutral-900 px-3.5 py-1.5 text-xs font-medium text-white cursor-pointer"
                        >
                          Lacak status
                        </button>
                      </div>
                    )}

                    {/* Instansi Tujuan */}
                    <div className="p-5 sm:p-6 space-y-2.5">
                      <span className="text-[11px] font-semibold text-neutral-500">
                        Instansi tujuan yang disarankan
                      </span>
                      <p className={`text-base font-bold leading-snug ${ragResult.routing.isPolice ? "text-red-700" : "text-teal-800"}`}>
                        {ragResult.routing.primary}
                      </p>
                      <p className="text-xs text-neutral-600 leading-relaxed">
                        {ragResult.routing.description}
                      </p>
                      <div className="flex flex-col sm:flex-row gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(ragResult.forwardTemplate);
                            setCopiedForward(true);
                            setTimeout(() => setCopiedForward(false), 1600);
                          }}
                          className="inline-flex min-h-[42px] items-center justify-center gap-1.5 bg-neutral-950 px-3.5 py-2 text-xs font-medium text-white hover:bg-neutral-800 cursor-pointer"
                        >
                          {copiedForward ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                          {copiedForward ? "Format tersalin" : "Salin format siap kirim"}
                        </button>
                        <a
                          href={ragResult.routing.portalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[42px] items-center justify-center gap-1 border border-neutral-300 bg-white px-3.5 py-2 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
                        >
                          Buka portal resmi <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>

                    {/* Ringkasan */}
                    <div className="p-5 sm:p-6 space-y-2">
                      <h3 className="text-xs font-semibold text-neutral-950">Ringkasan analisis</h3>
                      <p className="whitespace-pre-line text-xs text-neutral-700 leading-relaxed">
                        {ragResult.summary}
                      </p>
                    </div>

                    {/* Peraturan */}
                    <div className="p-5 sm:p-6 space-y-3.5">
                      <h3 className="text-xs font-semibold text-neutral-950">Peraturan &amp; celah hukum terkait</h3>
                      {ragResult.retrieved.laws.map((item) => (
                        <div key={item.id} className="space-y-0.5">
                          <div className="text-xs font-semibold text-neutral-900">{item.code}</div>
                          <p className="text-xs text-neutral-600 leading-relaxed">{item.summary}</p>
                        </div>
                      ))}
                    </div>

                    {/* Solusi */}
                    <div className="p-5 sm:p-6 space-y-3.5">
                      <h3 className="text-xs font-semibold text-neutral-950">Langkah aman &amp; hak pelapor</h3>
                      {ragResult.retrieved.solutions.map((item) => (
                        <div key={item.id} className="space-y-0.5">
                          <div className="text-xs font-semibold text-neutral-900">{item.code}</div>
                          <p className="text-xs text-neutral-600 leading-relaxed">{item.summary}</p>
                        </div>
                      ))}
                    </div>

                    <div className="bg-neutral-50 px-5 py-3.5 text-[11px] text-neutral-500">
                      Analisis ini bersifat referensi edukatif berdasarkan kajian peraturan antipungli, bukan nasihat atau putusan hukum resmi.
                    </div>
                  </div>
                )}
              </aside>
            </div>
          </div>
        )}

        {/* TAB 2: LACAK TIKET */}
        {activeTab === "lacak" && (
          <div className="max-w-3xl space-y-6">
            <div className="space-y-1.5">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950">Lacak status laporan</h1>
              <p className="text-sm text-neutral-600">
                Masukkan kode tiket untuk memantau tindak lanjut. Identitas pelapor dan bukti foto tidak pernah ditampilkan di halaman ini.
              </p>
            </div>

            <div className="border border-neutral-200 bg-white p-5 sm:p-8 space-y-6">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  lookupTicket(trackCode);
                }}
                className="flex flex-col sm:flex-row gap-2.5 max-w-md"
              >
                <input
                  type="text"
                  className={`${inputClass} font-mono flex-1`}
                  value={trackCode}
                  onChange={(e) => setTrackCode(e.target.value)}
                  placeholder="LP-2026-001"
                  required
                />
                <button
                  type="submit"
                  disabled={trackLoading}
                  className="min-h-[44px] bg-neutral-950 px-5 py-2 text-sm font-medium text-white hover:bg-neutral-800 cursor-pointer"
                >
                  {trackLoading ? "Mencari..." : "Cek status"}
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-500">
                <span>Contoh tiket:</span>
                {["LP-2026-001", "LP-2026-002"].map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => lookupTicket(code)}
                    className="font-mono text-neutral-800 underline underline-offset-4 hover:text-teal-700 cursor-pointer py-1"
                  >
                    {code}
                  </button>
                ))}
              </div>

              {trackNotFound && (
                <p className="border-l-2 border-amber-600 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                  Kode tiket tidak ditemukan. Periksa kembali penulisan kode tiket Anda.
                </p>
              )}

              {tracked && (
                <div className="space-y-6 border-t border-neutral-200 pt-6">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-sm">
                    <div>
                      <span className="block text-xs text-neutral-500">Kode tiket</span>
                      <strong className="font-mono text-neutral-950">{tracked.report.code}</strong>
                    </div>
                    <div>
                      <span className="block text-xs text-neutral-500">Tujuan penerusan</span>
                      <strong className="text-teal-800">{tracked.report.destination}</strong>
                    </div>
                    <div>
                      <span className="block text-xs text-neutral-500">Lokasi &amp; nominal</span>
                      <span className="font-medium text-neutral-900">
                        {tracked.report.lokasi_detail} (Rp{Number(tracked.report.nominal).toLocaleString("id-ID")})
                      </span>
                    </div>
                    <div>
                      <span className="block text-xs text-neutral-500">Tanggal lapor</span>
                      <span className="font-medium text-neutral-900">{tracked.report.created_at}</span>
                    </div>
                  </div>

                  <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {STATUS_STEPS.map((step, idx) => {
                      const activeIdx = STATUS_STEPS.indexOf(tracked.report.status);
                      const isDone = idx < activeIdx;
                      const isCurr = idx === activeIdx;
                      return (
                        <li
                          key={step}
                          className={`border p-3 text-xs ${
                            isCurr
                              ? "border-neutral-950 bg-neutral-950 text-white font-medium"
                              : isDone
                              ? "border-teal-700 bg-teal-50 text-teal-900 font-medium"
                              : "border-neutral-200 text-neutral-400"
                          }`}
                        >
                          <span className="font-mono block text-[11px] opacity-75">0{idx + 1}</span>
                          {step}
                        </li>
                      );
                    })}
                  </ol>

                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-neutral-950">Riwayat pembaruan</h3>
                    <ul className="space-y-2 text-xs text-neutral-600">
                      {tracked.logs.map((l, i) => (
                        <li key={i} className="border-l-2 border-neutral-200 pl-3 py-0.5 leading-relaxed">
                          <strong className="text-neutral-900">{l.status}</strong>{" "}
                          <span className="text-neutral-400">({l.created_at})</span> — {l.note}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: PANDUAN */}
        {activeTab === "panduan" && (
          <div className="max-w-4xl space-y-8 sm:space-y-10">
            <div className="space-y-2">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950">
                Panduan cek juru parkir resmi &amp; alur pelaporan
              </h1>
              <p className="text-sm sm:text-base text-neutral-600 leading-relaxed">
                Parkir liar tanpa kekerasan bukan ranah pidana polisi, melainkan ranah Perda Parkir (Dishub/Satpol PP) atau pengelola lokasi. Kepolisian menangani kasus yang mengandung unsur kekerasan atau pemerasan.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {[
                {
                  num: "01",
                  title: "Tanyakan karcis & tarif perda",
                  desc: "Parkir tepi jalan merupakan retribusi jasa umum dengan tarif resmi (UU 1/2022 HKPD & Perda Parkir). Pastikan ada karcis resmi dengan nominal tercetak.",
                },
                {
                  num: "02",
                  title: "Periksa nama penerima QRIS",
                  desc: "Rompi hijau neon dan QRIS mudah ditiru. Saat memindai QRIS, cek nama penerima di layar ponsel: harus atas nama pemda atau dinas, bukan perorangan.",
                },
                {
                  num: "03",
                  title: "Lapor aman tanpa konfrontasi",
                  desc: "Hindari perdebatan sendirian di tempat ramai. Catat lokasi dan nominalnya, lalu laporkan lewat jalur resmi. Identitas pelapor beriktikad baik dilindungi LPSK.",
                },
              ].map((g) => (
                <article key={g.num} className="border-t-2 border-neutral-900 pt-4 space-y-1.5">
                  <span className="font-mono text-xs text-teal-700 font-semibold">{g.num}</span>
                  <h2 className="text-base font-bold text-neutral-950">{g.title}</h2>
                  <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">{g.desc}</p>
                </article>
              ))}
            </div>

            <div className="border border-neutral-200 bg-white p-5 sm:p-8 space-y-5">
              <div>
                <h2 className="text-base font-bold text-neutral-950">Ke mana laporan diteruskan?</h2>
                <p className="mt-1 text-xs text-neutral-600">
                  Setiap kejadian diarahkan sesuai kewenangan instansi agar penanganan tepat sasaran.
                </p>
              </div>

              {/* Mobile: Stacked cards */}
              <div className="md:hidden divide-y divide-neutral-200 border-t border-neutral-200">
                {ROUTING_GUIDE.map((row) => (
                  <div key={row.kondisi} className="py-3.5 space-y-1">
                    <p className="text-xs text-neutral-500">{row.kondisi}</p>
                    <p className={`text-sm font-semibold ${row.urgent ? "text-red-700" : "text-neutral-950"}`}>
                      {row.instansi}
                    </p>
                    <p className="text-xs text-neutral-600">{row.dasar}</p>
                  </div>
                ))}
              </div>

              {/* Desktop: Clean table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-neutral-200 text-neutral-500">
                      <th className="py-3 pr-4 font-medium">Kondisi Kejadian</th>
                      <th className="py-3 pr-4 font-medium">Instansi Tujuan</th>
                      <th className="py-3 font-medium">Dasar Aturan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200">
                    {ROUTING_GUIDE.map((row) => (
                      <tr key={row.kondisi}>
                        <td className="py-3.5 pr-4">{row.kondisi}</td>
                        <td className={`py-3.5 pr-4 font-semibold ${row.urgent ? "text-red-700" : "text-neutral-950"}`}>
                          {row.instansi}
                        </td>
                        <td className="py-3.5 text-neutral-600">{row.dasar}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                <a
                  href="https://www.lapor.go.id/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 bg-neutral-950 px-4 py-2 text-xs font-medium text-white hover:bg-neutral-800"
                >
                  Buka SP4N-LAPOR! <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <a
                  href="https://ombudsman.go.id/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 border border-neutral-300 bg-white px-4 py-2 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
                >
                  Buka Ombudsman RI <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="hidden md:block border-t border-neutral-200 bg-white py-6 text-xs text-neutral-500">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-5 sm:px-8">
          <p>
            <strong className="text-neutral-900">LaporTarif.</strong> — Layanan edukasi &amp; pencatatan pungli parkir untuk masyarakat Indonesia.
          </p>
          <p>Pancasila Sila ke-2 &amp; ke-5 · SDGs 16.5 &amp; 16.6</p>
        </div>
      </footer>

      {/* MOBILE BOTTOM NAVIGATION BAR */}
      <nav
        aria-label="Navigasi bawah mobile"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-neutral-200 bg-white/95 backdrop-blur-md"
      >
        <div className="grid grid-cols-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchTab(item.id)}
                className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition cursor-pointer ${
                  active ? "text-teal-800" : "text-neutral-500"
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? "stroke-[2.2]" : "stroke-[1.7]"}`} />
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
