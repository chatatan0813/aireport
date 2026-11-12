// Peringatan "laporan harian belum diinput" untuk tab Live.
//
// Sumber (saat ini CBCST) boleh mengirim `laporanTerakhir` (YYYY-MM-DD) per
// divisi: tanggal laporan harian terakhir yang sudah diinput staf. Tanpa ini,
// omzet Rp 0 karena laporan belum diinput tidak bisa dibedakan dari omzet yang
// memang Rp 0, dan terlihat seperti datanya hilang.

export type DivisiTelat = {
  nama: string;
  laporanTerakhir: string; // YYYY-MM-DD
  hariTelat: number;
};

/** Laporan dianggap telat kalau tertinggal LEBIH dari sekian hari dari hari ini. */
export const BATAS_HARI_TELAT = 2;

const TANGGAL_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

function keHari(tanggal: string): number | null {
  const m = TANGGAL_ISO.exec(tanggal);
  if (!m) return null;
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isFinite(ms) ? Math.round(ms / 86_400_000) : null;
}

/**
 * Divisi yang laporan terakhirnya tertinggal lebih dari `batas` hari dari
 * `hariIni` (YYYY-MM-DD, WIB). Divisi tanpa `laporanTerakhir` yang valid
 * (sumber lain, Pomade, respons versi lama) dilewati, bukan dianggap telat.
 */
export function divisiTelat(
  divisions: { name: string; laporanTerakhir?: string | null }[],
  hariIni: string,
  batas: number = BATAS_HARI_TELAT
): DivisiTelat[] {
  const hariIniKe = keHari(hariIni);
  if (hariIniKe === null) return [];
  const hasil: DivisiTelat[] = [];
  for (const d of divisions) {
    if (typeof d.laporanTerakhir !== "string") continue;
    const terakhirKe = keHari(d.laporanTerakhir);
    if (terakhirKe === null) continue;
    const hariTelat = hariIniKe - terakhirKe;
    if (hariTelat > batas) hasil.push({ nama: d.name, laporanTerakhir: d.laporanTerakhir, hariTelat });
  }
  return hasil;
}
