import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bulanBerjalanWib, fetchInsentif } from "./insentif";

describe("bulanBerjalanWib", () => {
  it("uses the WIB calendar month, not the server's UTC month", () => {
    expect(bulanBerjalanWib(new Date("2026-09-30T18:00:00Z"))).toBe("2026-10");
  });
  it("is still September one hour earlier", () => {
    expect(bulanBerjalanWib(new Date("2026-09-30T16:00:00Z"))).toBe("2026-09");
  });
});

describe("fetchInsentif (reads HRD, the single source since 2026-12-15)", () => {
  beforeEach(() => vi.stubEnv("AIREPORT_LIVE_TOKEN", "token-uji"));
  afterEach(() => vi.unstubAllEnvs());

  const jawab = (body: unknown, status = 200) =>
    vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

  it("asks HRD for the chosen month with the API key and keeps each group's own source", async () => {
    const f = jawab({
      bulan: "2026-11", sumber: "dokumen", catatan: "Dokumen insentif November 2026 (Disetujui).",
      groups: [
        { sumber: "CBCST", divisi: "ChatBarber Cempaka", targetTercapai: null, keterangan: "997 kepala", catatan: null,
          pegawai: [{ nama: "Syarif", peran: null, basis: "234 kepala", insentif: 700000, bonus: 0, total: 700000 }] },
        { sumber: "Media", divisi: "Tim Media", targetTercapai: null, keterangan: "", catatan: null, pegawai: [],
          rincianDivisi: [{ divisi: "ChatBox", omzet: 1000, status: "Tercapai", insentif: 1, bonus: 3 }] },
      ],
    });
    const h = await fetchInsentif("2026-11", { fetchImpl: f });
    expect((f as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0][0]).toContain("/api/insentif-bulanan?bulan=2026-11");
    expect((f as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0][1].headers).toEqual({ "X-API-Key": "token-uji" });
    expect(h.gagal).toEqual([]);
    expect(h.catatan).toBe("Dokumen insentif November 2026 (Disetujui).");
    expect(h.groups.map((g) => g.sumber)).toEqual(["CBCST", "Media"]);
    expect(h.groups[0].pegawai[0].total).toBe(700000);
    expect(h.groups[1].rincianDivisi).toHaveLength(1);
  });

  it("reports HRD as failed on HTTP error, network error, or a body without groups", async () => {
    expect((await fetchInsentif("2026-12", { fetchImpl: jawab({ error: "x" }, 502) })).gagal).toEqual(["HRD"]);
    expect((await fetchInsentif("2026-12", { fetchImpl: vi.fn(async () => { throw new Error("down"); }) as unknown as typeof fetch })).gagal).toEqual(["HRD"]);
    expect((await fetchInsentif("2026-12", { fetchImpl: jawab({ ok: true }) })).gagal).toEqual(["HRD"]);
  });

  it("throws when the token is not configured instead of calling HRD unauthenticated", async () => {
    vi.stubEnv("AIREPORT_LIVE_TOKEN", "");
    await expect(fetchInsentif("2026-11", { fetchImpl: jawab({ groups: [] }) })).rejects.toThrow(/AIREPORT_LIVE_TOKEN/);
  });
});
