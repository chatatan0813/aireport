import { describe, expect, it } from "vitest";
import { divisiTelat } from "./laporan-telat";

describe("divisiTelat", () => {
  const hariIni = "2026-11-12";

  it("menandai divisi yang laporannya tertinggal lebih dari 2 hari", () => {
    expect(
      divisiTelat([{ name: "ChatBarber Cempaka", laporanTerakhir: "2026-10-31" }], hariIni)
    ).toEqual([{ nama: "ChatBarber Cempaka", laporanTerakhir: "2026-10-31", hariTelat: 12 }]);
  });

  it("tertinggal tepat 2 hari belum dianggap telat, 3 hari sudah", () => {
    expect(divisiTelat([{ name: "A", laporanTerakhir: "2026-11-10" }], hariIni)).toEqual([]);
    expect(divisiTelat([{ name: "A", laporanTerakhir: "2026-11-09" }], hariIni)).toHaveLength(1);
  });

  it("melewati divisi tanpa laporanTerakhir (sumber lain, Pomade, respons lama)", () => {
    expect(
      divisiTelat(
        [{ name: "CHTTN" }, { name: "Pomade Cempaka", laporanTerakhir: null }, { name: "X", laporanTerakhir: "kemarin" }],
        hariIni
      )
    ).toEqual([]);
  });

  it("menghitung selisih lintas tahun", () => {
    expect(divisiTelat([{ name: "A", laporanTerakhir: "2026-12-30" }], "2027-01-04")).toEqual([
      { nama: "A", laporanTerakhir: "2026-12-30", hariTelat: 5 },
    ]);
  });

  it("hariIni tidak valid tidak menghasilkan peringatan", () => {
    expect(divisiTelat([{ name: "A", laporanTerakhir: "2026-10-31" }], "")).toEqual([]);
  });
});
