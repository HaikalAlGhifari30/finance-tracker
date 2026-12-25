import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { parseIndonesianVoiceExpense } from "./voice-expense-parser";

const mockOptions = {
  members: [
    { id: "m-haikal", name: "Haikal" },
    { id: "m-diva", name: "Diva" },
  ],
  accounts: [
    { id: "acc-bca-haikal", name: "BCA Haikal", memberId: "m-haikal" },
    { id: "acc-mandiri-diva", name: "Mandiri Diva", memberId: "m-diva" },
    { id: "acc-cash", name: "Dompet Tunai", memberId: "m-haikal" },
  ],
  categories: [
    { id: "cat-makan", name: "Makan & Minum" },
    { id: "cat-transport", name: "Transportasi" },
    { id: "cat-tagihan", name: "Tagihan & Kuota" },
  ],
};

describe("parseIndonesianVoiceExpense", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-25T10:00:00+07:00"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("parses numeric shorthand (rb/jt/k), member, account, and category synonyms", () => {
    const res = parseIndonesianVoiceExpense(
      "Beli kopi 35rb pakai BCA Haikal",
      mockOptions
    );

    expect(res.amount).toBe(35_000);
    expect(res.memberId).toBe("m-haikal");
    expect(res.accountId).toBe("acc-bca-haikal");
    expect(res.categoryId).toBe("cat-makan");
    expect(res.date).toBe("2026-12-25");
    expect(res.missingFields).toEqual([]);
  });

  it("parses spoken Indonesian number words and relative date 'kemarin'", () => {
    const res = parseIndonesianVoiceExpense(
      "Isi bensin seratus dua puluh lima ribu kemarin untuk Diva pakai Mandiri",
      mockOptions
    );

    expect(res.amount).toBe(125_000);
    expect(res.date).toBe("2026-12-24");
    expect(res.memberId).toBe("m-diva");
    expect(res.accountId).toBe("acc-mandiri-diva");
    expect(res.categoryId).toBe("cat-transport");
    expect(res.missingFields).toEqual([]);
  });

  it("detects 'tabungan' as SAVINGS and reports missing fields honestly", () => {
    const res = parseIndonesianVoiceExpense("Bayar sesuatu dari tabungan", mockOptions);

    expect(res.amount).toBeNull();
    expect(res.accountId).toBe("SAVINGS");
    expect(res.missingFields).toEqual(["Nominal", "Kategori", "Anggota"]);
  });

  it("matches 'setengah juta' and cash/tunai fallback", () => {
    const res = parseIndonesianVoiceExpense(
      "Bayar kuota setengah juta tunai",
      mockOptions
    );

    expect(res.amount).toBe(500_000);
    expect(res.accountId).toBe("acc-cash");
    expect(res.categoryId).toBe("cat-tagihan");
  });
});
