"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import DivisiCard from "@/components/DivisiCard";
import OmzetChart from "@/components/OmzetChart";
import RiwayatTable from "@/components/RiwayatTable";
import PayrollTable from "@/components/PayrollTable";
import InsentifPanel from "@/components/InsentifPanel";
import KalkulatorGaji from "@/components/KalkulatorGaji";
import GoogleRatingPanel from "@/components/GoogleRatingPanel";
import SorotanTiles from "@/components/SorotanTiles";
import type { SnapshotTerbaru, RiwayatEntri, PayrollEntri, PeriodeOption, Divisi } from "@/lib/transform";
import { getPeriodeOptions, buildSnapshotForPeriode } from "@/lib/transform";
import { formatTanggalIso } from "@/lib/tanggal";
import type { DivisiTelat } from "@/lib/laporan-telat";

type LaporanResponse = {
  snapshotTerbaru: SnapshotTerbaru | null;
  riwayat: RiwayatEntri[];
  payroll: PayrollEntri[];
  stale: boolean;
};

type LiveResponse = {
  divisi: Divisi[];
  gagal: string[];
  telat?: DivisiTelat[];
  awal: string;
  akhir: string;
};

const TABS = ["Live", "Ringkasan", "Payroll", "Insentif", "Kalkulator Gaji", "Google Rating"] as const;
// Riwayat jarang dibuka, jadi tidak ikut baris tab — dibuka dari tombol di samping Keluar.
type Tab = (typeof TABS)[number] | "Riwayat";

const GRID_VARIANTS = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07 } },
};
const CARD_VARIANTS = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: "easeOut" as const } },
};

export default function DashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<LaporanResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("Live");
  const [periodeKey, setPeriodeKey] = useState<string>("terbaru");
  const [live, setLive] = useState<LiveResponse | null>(null);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [liveLoading, setLiveLoading] = useState(false);

  const muatLive = () => {
    setLiveLoading(true);
    setLiveError(null);
    fetch("/api/live")
      .then((res) => {
        if (res.status === 401) {
          router.push("/login");
          return null;
        }
        if (!res.ok) throw new Error("gagal");
        return res.json();
      })
      .then((json) => {
        if (json) setLive(json);
      })
      .catch(() => setLiveError("Gagal memuat data live, hubungi admin"))
      .finally(() => setLiveLoading(false));
  };

  useEffect(() => {
    if (tab === "Live" && !live && !liveLoading) muatLive();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  useEffect(() => {
    fetch("/api/laporan")
      .then((res) => {
        if (res.status === 401) {
          router.push("/login");
          return null;
        }
        if (!res.ok) throw new Error("gagal");
        return res.json();
      })
      .then((json) => {
        if (json) setData(json);
      })
      .catch(() => setError("Gagal memuat data, hubungi admin"));
  }, [router]);

  const handleLogout = () => {
    fetch("/api/logout", { method: "POST" }).finally(() => router.push("/login"));
  };

  if (error) {
    return <div className="min-h-screen p-8 text-rose-400">{error}</div>;
  }
  if (!data) {
    return <div className="min-h-screen p-8 text-slate-400">Memuat...</div>;
  }

  const keyOf = (p: PeriodeOption) => `${p.jenisLaporan}|${p.rentangDari}|${p.rentangSampai}`;
  const periodeOptions = getPeriodeOptions(data.riwayat);
  const periodeDipilih = periodeOptions.find((p) => keyOf(p) === periodeKey);
  const snapshotDitampilkan =
    periodeKey === "terbaru" || !periodeDipilih
      ? data.snapshotTerbaru
      : (buildSnapshotForPeriode(data.riwayat, periodeDipilih) ?? data.snapshotTerbaru);

  return (
    <div className="min-h-screen p-6 md:p-10">
      <header className="mb-6 print:hidden">
        <div className="flex items-start justify-between gap-4">
          <h1 className="flex items-center gap-3 md:gap-5">
            {/* Logo putih Chatatan Group menggantikan teks nama grup. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo/chatatan-group.png" alt="Chatatan Group" width={800} height={467} className="h-16 w-auto drop-shadow-[0_0_24px_rgba(198,255,61,0.18)] md:h-28" />
            <span className="font-display judul-glow border-l border-white/[0.12] pl-3 text-lg font-semibold leading-tight tracking-tight text-slate-50 md:pl-5 md:text-2xl">
              AI <span className="text-lime-300">Reporting</span>
            </span>
          </h1>
          <div className="flex shrink-0 gap-2">
          <button
            onClick={() => setTab("Riwayat")}
            className={`rounded-xl border px-3 py-1.5 text-sm font-medium transition ${
              tab === "Riwayat"
                ? "border-transparent tab-aktif"
                : "elev-control text-slate-300 hover:border-lime-400/30 hover:text-lime-300"
            }`}
          >
            Riwayat
          </button>
          <button
            onClick={handleLogout}
            className="shrink-0 rounded-xl border elev-control px-3 py-1.5 text-sm font-medium text-slate-300 transition hover:border-lime-400/30 hover:text-lime-300"
          >
            Keluar
          </button>
          </div>
        </div>
        {data.stale && (
          <div className="mt-2 rounded-lg bg-amber-950/40 px-4 py-2 text-sm text-amber-400 ring-1 ring-amber-900">
            Gagal memuat data terbaru, menampilkan data terakhir tersimpan.
          </div>
        )}
        {snapshotDitampilkan && (
          <p className="mt-1 text-sm text-slate-400">
            {snapshotDitampilkan.jenisLaporan} · {formatTanggalIso(snapshotDitampilkan.rentangDari)} s.d. {formatTanggalIso(snapshotDitampilkan.rentangSampai)} · dibuat {formatTanggalIso(snapshotDitampilkan.tanggalGenerate)}
          </p>
        )}
      </header>

      <nav className="elev-control mb-6 inline-flex flex-wrap gap-1 rounded-full border p-1 print:hidden">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`font-display relative rounded-full px-4 py-2 text-sm font-semibold transition ${
              tab === t ? "tab-aktif" : "text-slate-400 hover:bg-white/[0.05] hover:text-slate-100"
            }`}
          >
            {t}
          </button>
        ))}
      </nav>

      {tab === "Ringkasan" && (
        <div className="mb-4 max-w-xs print:hidden">
          <label className="mb-1 block text-sm font-medium text-slate-300" htmlFor="periode">
            Periode
          </label>
          <select
            id="periode"
            value={periodeKey}
            onChange={(e) => setPeriodeKey(e.target.value)}
            className="w-full rounded-xl border elev-control px-3 py-2 text-sm text-slate-100 focus:border-lime-400/40 focus:outline-none"
          >
            <option value="terbaru">Terbaru</option>
            {periodeOptions.map((p) => (
              <option key={keyOf(p)} value={keyOf(p)}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
      )}

      <AnimatePresence mode="wait">
      <motion.div
        key={tab}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.2 }}
      >
      {tab === "Ringkasan" && snapshotDitampilkan && (
        <motion.div key={periodeKey} initial="hidden" animate="show" variants={GRID_VARIANTS} className="space-y-6">
          <SorotanTiles divisi={snapshotDitampilkan.divisi} />
          <OmzetChart divisi={snapshotDitampilkan.divisi} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {snapshotDitampilkan.divisi.map((d, i) => (
              <motion.div key={d.nama} variants={CARD_VARIANTS}>
                <DivisiCard divisi={d} index={i} />
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}
      {tab === "Ringkasan" && !snapshotDitampilkan && (
        <p className="text-slate-400">Belum ada laporan tersimpan.</p>
      )}

      {tab === "Live" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-400">
              {live ? `Bulan berjalan · ${formatTanggalIso(live.awal)} s.d. ${formatTanggalIso(live.akhir)}` : "Bulan berjalan"} — ditarik langsung dari 3 aplikasi, tanpa narasi AI.
            </p>
            <button
              onClick={muatLive}
              disabled={liveLoading}
              className="shrink-0 rounded-xl border elev-control px-3 py-1.5 text-sm font-medium text-slate-300 transition hover:border-lime-400/30 hover:text-lime-300 disabled:opacity-50"
            >
              {liveLoading ? "Memuat..." : "Refresh"}
            </button>
          </div>

          {liveError && <p className="text-rose-400">{liveError}</p>}

          {live && live.gagal.length > 0 && (
            <div className="rounded-lg bg-amber-950/40 px-4 py-2 text-sm text-amber-400 ring-1 ring-amber-900">
              Gagal ambil data dari: {live.gagal.join(", ")} — divisi terkait tidak masuk di bawah ini.
            </div>
          )}

          {live && live.telat && live.telat.length > 0 && (
            <div className="rounded-lg bg-amber-950/40 px-4 py-2 text-sm text-amber-400 ring-1 ring-amber-900">
              <p className="font-medium">Laporan harian belum diinput — angka divisi berikut belum lengkap:</p>
              <ul className="mt-1 list-disc pl-5">
                {live.telat.map((t) => (
                  <li key={t.nama}>
                    {t.nama}: laporan terakhir {formatTanggalIso(t.laporanTerakhir)} ({t.hariTelat} hari lalu)
                  </li>
                ))}
              </ul>
            </div>
          )}

          {live && live.divisi.length > 0 && (
            <motion.div initial="hidden" animate="show" variants={GRID_VARIANTS} className="space-y-6">
              <SorotanTiles divisi={live.divisi} />
              <OmzetChart divisi={live.divisi} />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {live.divisi.map((d, i) => (
                  <motion.div key={d.nama} variants={CARD_VARIANTS}>
                    <DivisiCard divisi={d} index={i} />
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}

          {live && live.divisi.length === 0 && !liveLoading && (
            <p className="text-slate-400">Tidak ada data.</p>
          )}

          {!live && liveLoading && <p className="text-slate-400">Memuat data live...</p>}
        </div>
      )}

      {tab === "Riwayat" && <RiwayatTable riwayat={data.riwayat} />}
      {tab === "Payroll" && <PayrollTable payroll={data.payroll} />}
      {tab === "Insentif" && <InsentifPanel />}
      {tab === "Kalkulator Gaji" && (
        <KalkulatorGaji />
      )}
      {tab === "Google Rating" && <GoogleRatingPanel />}
      </motion.div>
      </AnimatePresence>
    </div>
  );
}
