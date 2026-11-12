import type { Divisi } from "@/lib/transform";
import { divisiTelat, type DivisiTelat } from "../laporan-telat";

export type RawDivision = {
  name: string;
  omzet: number;
  laba?: number | null;
  target: number;
  jumlahTransaksi?: number | null;
  jumlahPcs?: number | null;
  /** Tanggal laporan harian terakhir (YYYY-MM-DD); saat ini hanya dikirim CBCST. */
  laporanTerakhir?: string | null;
};

type DailyReportResponse = { from: string; to: string; divisions: RawDivision[] };

const SUMBER: { nama: string; url: string }[] = [
  { nama: "CBCST", url: "https://cbcst.chatatangroup.com/api/external/daily-report" },
  { nama: "CHTTN", url: "https://chttn.chatatangroup.com/daftar-laporan-eksternal-harian" },
  { nama: "ChatBox", url: "https://chatbox.chatatangroup.com/api/external/daily-report" },
];

// Rentang bulan berjalan (month-to-date) dalam WIB (UTC+7), sama seperti
// perhitungan "Dekade"-nya AI Reporting n8n workflow.
export function rentangBulanBerjalan(): { awal: string; akhir: string } {
  const jkt = new Date(Date.now() + 7 * 3600 * 1000);
  const y = jkt.getUTCFullYear();
  const m = jkt.getUTCMonth() + 1;
  const d = jkt.getUTCDate();
  const pad = (n: number) => String(n).padStart(2, "0");
  return { awal: `${y}-${pad(m)}-01`, akhir: `${y}-${pad(m)}-${pad(d)}` };
}

/**
 * Rentang satu bulan `bulan` (YYYY-MM): tgl 1 s.d. akhir bulan, atau s.d. hari
 * ini kalau itu bulan berjalan. null kalau format salah atau bulan di masa depan.
 */
export function rentangBulan(bulan: string): { awal: string; akhir: string } | null {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(bulan);
  if (!m) return null;
  const berjalan = rentangBulanBerjalan();
  const bulanBerjalan = berjalan.awal.slice(0, 7);
  if (bulan > bulanBerjalan) return null;
  if (bulan === bulanBerjalan) return berjalan;
  const hariTerakhir = new Date(Date.UTC(Number(m[1]), Number(m[2]), 0)).getUTCDate();
  return { awal: `${bulan}-01`, akhir: `${bulan}-${String(hariTerakhir).padStart(2, "0")}` };
}

export function satuanDanCapaian(name: string, d: RawDivision): { satuan: string; capaian: number } {
  if (name.startsWith("ChatBarber")) return { satuan: "kepala", capaian: Number(d.jumlahTransaksi) || 0 };
  if (name.startsWith("ChatShoeTreatment")) return { satuan: "pekerjaan", capaian: Number(d.jumlahTransaksi) || 0 };
  if (name === "KONVEKSI") return { satuan: "pcs", capaian: Number(d.jumlahPcs) || 0 };
  return { satuan: "Rupiah", capaian: Number(d.omzet) || 0 };
}

export function statusDari(capaian: number, target: number): string {
  if (target <= 0) return "Target belum diatur";
  return capaian >= target ? "Tercapai" : "Belum Tercapai";
}

/**
 * Status "Tercapai"/"Belum Tercapai" satu divisi, dengan satuan capaian yang
 * BENAR per jenis divisi (kepala untuk ChatBarber, pekerjaan untuk
 * ChatShoeTreatment, pcs untuk KONVEKSI, Rupiah untuk sisanya) -- dipakai di
 * mana pun perlu status sebuah divisi dari respons daily-report, supaya
 * tidak ada tempat lain yang keliru membandingkan omzet Rupiah langsung ke
 * target yang sebenarnya satuan kepala/pekerjaan/pcs.
 */
export function statusDivisi(name: string, d: RawDivision): string {
  const { capaian } = satuanDanCapaian(name, d);
  return statusDari(capaian, Number(d.target) || 0);
}

export async function fetchLiveDivisi(
  rentang: { awal: string; akhir: string } = rentangBulanBerjalan()
): Promise<{ divisi: Divisi[]; gagal: string[]; telat: DivisiTelat[] }> {
  const token = process.env.AIREPORT_LIVE_TOKEN;
  if (!token) throw new Error("AIREPORT_LIVE_TOKEN is not set");

  const { awal, akhir } = rentang;
  const gagal: string[] = [];

  const hasil = await Promise.all(
    SUMBER.map(async (s) => {
      try {
        const res = await fetch(`${s.url}?from=${awal}&to=${akhir}`, {
          headers: { "X-API-Key": token },
          cache: "no-store",
        });
        if (!res.ok) {
          gagal.push(s.nama);
          return [];
        }
        const json: DailyReportResponse = await res.json();
        return Array.isArray(json.divisions) ? json.divisions : [];
      } catch {
        gagal.push(s.nama);
        return [];
      }
    })
  );

  const divisi: Divisi[] = hasil.flat().map((d) => {
    const { satuan, capaian } = satuanDanCapaian(d.name, d);
    const target = Number(d.target) || 0;
    return {
      nama: d.name,
      omzet: Number(d.omzet) || 0,
      laba: d.laba === undefined || d.laba === null ? null : Number(d.laba),
      capaian,
      target,
      satuanTarget: satuan,
      status: statusDari(capaian, target),
      laporanAi: "",
      sumberAi: "live",
    };
  });

  // Dibandingkan ke hari ini (WIB), bukan ke akhir rentang: yang dicari adalah
  // "staf belum input", terlepas dari bulan yang sedang dilihat.
  const telat = divisiTelat(hasil.flat(), rentangBulanBerjalan().akhir);

  return { divisi, gagal, telat };
}
