"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Download, LogOut, ArrowLeft, Lock } from "lucide-react";
import BrandLogo from "@/components/BrandLogo";

interface AdminReportRow {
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
  status: string;
  destination: string;
}

const STATUS_STEPS = ["Diterima", "Diverifikasi Admin", "Diteruskan", "Ditanggapi"];
const DEST_OPTIONS = [
  "SP4N-LAPOR! & Dishub Daerah",
  "Pengelola Lokasi & SP4N-LAPOR!",
  "SP4N-LAPOR! & Ombudsman RI",
  "Kepolisian (110) & LPSK",
];

export default function AdminPage() {
  const [token, setToken] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [reports, setReports] = useState<AdminReportRow[]>([]);
  const [drafts, setDrafts] = useState<Record<string, { status: string; destination: string }>>({});
  const [savingCode, setSavingCode] = useState("");

  useEffect(() => {
    const saved = sessionStorage.getItem("laportarif_admin_token");
    if (saved) {
      setToken(saved);
      fetchReports(saved);
    }
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError("");
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Kredensial tidak valid.");
      setToken(data.token);
      sessionStorage.setItem("laportarif_admin_token", data.token);
      fetchReports(data.token);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : "Gagal masuk.");
    }
  }

  async function fetchReports(authToken: string) {
    const res = await fetch("/api/admin/reports", {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.status === 401) {
      setToken("");
      sessionStorage.removeItem("laportarif_admin_token");
      return;
    }
    const data = await res.json();
    const rows = (data.reports || []) as AdminReportRow[];
    setReports(rows);
    const map: Record<string, { status: string; destination: string }> = {};
    for (const r of rows) {
      map[r.code] = { status: r.status, destination: r.destination };
    }
    setDrafts(map);
  }

  async function saveRow(code: string) {
    const draft = drafts[code];
    if (!draft || !token) return;
    setSavingCode(code);
    try {
      const res = await fetch(`/api/admin/reports/${encodeURIComponent(code)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(draft),
      });
      if (res.ok) await fetchReports(token);
    } finally {
      setSavingCode("");
    }
  }

  if (!token) {
    return (
      <div className="min-h-screen bg-[#FAFAFA] flex items-center justify-center px-4">
        <div className="w-full max-w-sm border border-neutral-200 bg-white p-8">
          <div className="mb-6 flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-neutral-900">
              <Lock className="h-4 w-4 text-neutral-500" />
              Panel Verifikator
            </span>
            <Link href="/" className="text-xs text-neutral-500 hover:text-neutral-900 inline-flex items-center gap-1">
              <ArrowLeft className="h-3.5 w-3.5" /> Kembali
            </Link>
          </div>
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1.5">Username</label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none"
                autoComplete="username"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1.5">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none"
                autoComplete="current-password"
              />
            </div>
            {loginError && <p className="text-xs text-red-600">{loginError}</p>}
            <button
              type="submit"
              className="w-full bg-neutral-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-neutral-800 transition cursor-pointer"
            >
              Masuk
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-neutral-900">
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/">
              <BrandLogo compact />
            </Link>
            <span className="text-xs text-neutral-400">/</span>
            <span className="text-xs font-medium text-neutral-600">Verifikator</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`/api/admin/export?token=${encodeURIComponent(token)}`}
              className="inline-flex min-h-[38px] items-center gap-1.5 border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </a>
            <button
              type="button"
              onClick={() => {
                setToken("");
                sessionStorage.removeItem("laportarif_admin_token");
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-neutral-800 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" /> Keluar
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 space-y-6">
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
          <div className="border border-neutral-200 bg-white p-3 sm:p-4">
            <span className="text-[11px] sm:text-xs text-neutral-500">Total</span>
            <p className="mt-1 font-mono text-xl sm:text-2xl font-semibold text-neutral-900">{reports.length}</p>
          </div>
          <div className="border border-neutral-200 bg-white p-3 sm:p-4">
            <span className="text-[11px] sm:text-xs text-neutral-500">Diteruskan</span>
            <p className="mt-1 font-mono text-xl sm:text-2xl font-semibold text-teal-700">
              {reports.filter((r) => r.status === "Diteruskan" || r.status === "Ditanggapi").length}
            </p>
          </div>
          <div className="border border-neutral-200 bg-white p-3 sm:p-4">
            <span className="text-[11px] sm:text-xs text-neutral-500">QRIS Pribadi</span>
            <p className="mt-1 font-mono text-xl sm:text-2xl font-semibold text-amber-700">
              {reports.filter((r) => r.pembayaran === "qris-pribadi").length}
            </p>
          </div>
        </div>

        {/* Mobile stacked cards */}
        <div className="md:hidden space-y-3">
          {reports.map((r) => {
            const draft = drafts[r.code] || { status: r.status, destination: r.destination };
            const photoUrl = r.photo_filename
              ? `/api/admin/uploads/${encodeURIComponent(r.photo_filename)}?token=${encodeURIComponent(token)}`
              : "";
            return (
              <div key={r.code} className="border border-neutral-200 bg-white p-4 space-y-3 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono font-bold text-neutral-900">{r.code}</div>
                    <div className="text-[11px] text-neutral-400">{r.created_at}</div>
                  </div>
                  {r.is_anonymous ? (
                    <span className="border border-neutral-200 bg-neutral-50 px-2 py-0.5 text-[11px] text-neutral-600">
                      Anonim
                    </span>
                  ) : (
                    <span className="text-[11px] font-medium text-neutral-800">{r.reporter_name || "-"}</span>
                  )}
                </div>
                <div>
                  <div className="font-semibold text-neutral-900">
                    {r.lokasi_detail} — <span className="font-mono">Rp{Number(r.nominal).toLocaleString("id-ID")}</span>
                  </div>
                  <p className="mt-1 text-neutral-600 leading-relaxed">{r.kronologi}</p>
                </div>
                {photoUrl && (
                  <a href={photoUrl} target="_blank" rel="noopener noreferrer" className="inline-block">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photoUrl} alt={r.code} className="h-16 w-24 object-cover border border-neutral-200" />
                  </a>
                )}
                <div className="grid grid-cols-1 gap-2 pt-1">
                  <select
                    className="w-full min-h-[40px] border border-neutral-300 bg-white px-2.5 py-2 text-xs"
                    value={draft.status}
                    onChange={(e) =>
                      setDrafts((prev) => ({ ...prev, [r.code]: { ...draft, status: e.target.value } }))
                    }
                  >
                    {STATUS_STEPS.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  <select
                    className="w-full min-h-[40px] border border-neutral-300 bg-white px-2.5 py-2 text-xs"
                    value={draft.destination}
                    onChange={(e) =>
                      setDrafts((prev) => ({ ...prev, [r.code]: { ...draft, destination: e.target.value } }))
                    }
                  >
                    {DEST_OPTIONS.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={savingCode === r.code}
                    onClick={() => saveRow(r.code)}
                    className="min-h-[40px] w-full bg-neutral-900 px-3 py-2 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
                  >
                    {savingCode === r.code ? "Menyimpan..." : "Simpan perubahan"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="hidden md:block border border-neutral-200 bg-white overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50 text-neutral-600">
                <th className="p-3.5 font-semibold">Tiket &amp; Pelapor (Privat)</th>
                <th className="p-3.5 font-semibold">Lokasi &amp; Kronologi</th>
                <th className="p-3.5 font-semibold">Bukti</th>
                <th className="p-3.5 font-semibold">Status &amp; Tujuan</th>
                <th className="p-3.5 font-semibold">Simpan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {reports.map((r) => {
                const draft = drafts[r.code] || { status: r.status, destination: r.destination };
                const photoUrl = r.photo_filename
                  ? `/api/admin/uploads/${encodeURIComponent(r.photo_filename)}?token=${encodeURIComponent(token)}`
                  : "";
                return (
                  <tr key={r.code} className="align-top">
                    <td className="p-3.5 space-y-1">
                      <div className="font-mono font-semibold text-neutral-900">{r.code}</div>
                      <div className="text-[11px] text-neutral-400">{r.created_at}</div>
                      {r.is_anonymous ? (
                        <span className="inline-block border border-neutral-200 bg-neutral-50 px-2 py-0.5 text-[11px] text-neutral-600">
                          Anonim
                        </span>
                      ) : (
                        <div className="pt-1 text-[11px] text-neutral-600">
                          <strong className="text-neutral-900">{r.reporter_name || "-"}</strong>
                          <div>{r.reporter_role}</div>
                          <div>
                            {r.reporter_faculty} {r.reporter_contact ? `· ${r.reporter_contact}` : ""}
                          </div>
                        </div>
                      )}
                    </td>
                    <td className="p-3.5 max-w-sm space-y-1">
                      <div className="font-semibold text-neutral-900">
                        {r.lokasi_detail} — <span className="font-mono">Rp{Number(r.nominal).toLocaleString("id-ID")}</span>
                      </div>
                      <div className="text-[11px] text-neutral-500">
                        {r.vehicle_type} · Karcis: {r.karcis} · Bayar: {r.pembayaran}
                        {r.qris_recipient ? ` (${r.qris_recipient})` : ""} · Ancaman: {r.ancaman}
                      </div>
                      <p className="text-neutral-600 leading-relaxed">{r.kronologi}</p>
                    </td>
                    <td className="p-3.5">
                      {photoUrl ? (
                        <a href={photoUrl} target="_blank" rel="noopener noreferrer">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={photoUrl} alt={r.code} className="h-12 w-16 object-cover border border-neutral-200" />
                        </a>
                      ) : (
                        <span className="text-neutral-400">—</span>
                      )}
                    </td>
                    <td className="p-3.5 space-y-1.5 min-w-[180px]">
                      <select
                        className="w-full border border-neutral-300 bg-white px-2 py-1.5 text-xs"
                        value={draft.status}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [r.code]: { ...draft, status: e.target.value },
                          }))
                        }
                      >
                        {STATUS_STEPS.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                      <select
                        className="w-full border border-neutral-300 bg-white px-2 py-1.5 text-xs"
                        value={draft.destination}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [r.code]: { ...draft, destination: e.target.value },
                          }))
                        }
                      >
                        {DEST_OPTIONS.map((d) => (
                          <option key={d} value={d}>{d}</option>
                        ))}
                      </select>
                    </td>
                    <td className="p-3.5">
                      <button
                        type="button"
                        disabled={savingCode === r.code}
                        onClick={() => saveRow(r.code)}
                        className="bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
                      >
                        {savingCode === r.code ? "..." : "Simpan"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
