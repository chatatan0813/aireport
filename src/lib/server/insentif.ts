import { normalisasiGroups, type InsentifGroup, type InsentifResponse, type InsentifRincianDivisi } from "../insentif";

// Insentif satu pintu (keputusan pemilik 2026-12-15): HRD memegang semua aturan insentif dan menjadi sumber angka
// resmi. Tab "Insentif" membaca satu endpoint HRD: dokumen insentif bulan itu bila sudah ada (angka yang dibayar),
// kalau belum pratinjau dengan aturan HRD. Tidak ada lagi panggilan ke CHTTN/CBCST/ChatBox atau rumus Tim Media
// di sini -- semuanya sudah termasuk di jawaban HRD.
const URL_HRD = process.env.HRD_INSENTIF_URL || "https://hrd.chatatangroup.com/api/insentif-bulanan";
const BATAS_WAKTU_MS = 30_000;

// Bulan kalender dalam WIB (UTC+7) -- sama dengan rentangBulanBerjalan() di
// live.ts dan workflow n8n, supaya "bulan ini" di tab Live dan tab Insentif
// selalu bulan yang sama (server jalan di UTC, jadi tidak boleh pakai jam lokal).
// Dipakai sebagai default server-side kalau pemanggil tidak kirim ?bulan=.
export function bulanBerjalanWib(now: Date = new Date()): string {
  return new Date(now.getTime() + 7 * 3600 * 1000).toISOString().slice(0, 7);
}

// Group dari HRD membawa sumber aplikasinya sendiri (CBCST, CHTTN, ChatBox, Media, Manajemen, ...), dan grup
// Tim Media membawa rincianDivisi.
function groupsHrd(raw: unknown): InsentifGroup[] | null {
  const groups = normalisasiGroups(raw, "HRD");
  if (groups === null) return null;
  const asli = (raw as { groups: Record<string, unknown>[] }).groups.filter((g) => !!g && typeof g === "object");
  return groups.map((g, i) => {
    const a = asli[i] ?? {};
    const sumber = typeof a.sumber === "string" && a.sumber.trim() ? a.sumber.trim() : g.sumber;
    const rincian = Array.isArray(a.rincianDivisi) ? (a.rincianDivisi as InsentifRincianDivisi[]) : undefined;
    return rincian ? { ...g, sumber, rincianDivisi: rincian } : { ...g, sumber };
  });
}

export async function fetchInsentif(bulan: string, opsi: { fetchImpl?: typeof fetch } = {}): Promise<InsentifResponse> {
  // Token yang sama dengan tab "Live" (HRD menerimanya di X-API-Key).
  const token = process.env.AIREPORT_LIVE_TOKEN;
  if (!token) throw new Error("AIREPORT_LIVE_TOKEN is not set");
  const fetchImpl = opsi.fetchImpl ?? fetch;
  try {
    const res = await fetchImpl(`${URL_HRD}?bulan=${bulan}`, {
      headers: { "X-API-Key": token },
      cache: "no-store",
      signal: AbortSignal.timeout(BATAS_WAKTU_MS),
    });
    if (!res.ok) return { bulan, groups: [], gagal: ["HRD"] };
    const raw = await res.json();
    const groups = groupsHrd(raw);
    if (groups === null) return { bulan, groups: [], gagal: ["HRD"] };
    const catatan = typeof raw?.catatan === "string" && raw.catatan.trim() ? raw.catatan.trim() : undefined;
    return { bulan, groups, gagal: [], ...(catatan ? { catatan } : {}) };
  } catch {
    return { bulan, groups: [], gagal: ["HRD"] };
  }
}
