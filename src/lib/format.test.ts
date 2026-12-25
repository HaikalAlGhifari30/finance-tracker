import { describe, it, expect } from "vitest";
import {
  formatRupiah,
  unformatRupiah,
  parsePurityToKarat,
  formatPurityKarat,
} from "./format";

describe("formatRupiah & unformatRupiah", () => {
  it("formats numbers and numeric strings into Indonesian thousand-separated format", () => {
    expect(formatRupiah(50000)).toBe("50.000");
    expect(formatRupiah("1500000")).toBe("1.500.000");
    expect(formatRupiah("Rp 25.000")).toBe("25.000");
    expect(formatRupiah(0)).toBe("0");
    expect(formatRupiah("")).toBe("");
  });

  it("strips non-digit characters in unformatRupiah", () => {
    expect(unformatRupiah("Rp 50.000")).toBe("50000");
    expect(unformatRupiah("1.250.000")).toBe("1250000");
    expect(unformatRupiah("abc")).toBe("");
  });
});

describe("parsePurityToKarat & formatPurityKarat", () => {
  it("converts percentage purity strings to standard Indonesian karat values", () => {
    expect(parsePurityToKarat("70%")).toBe(17);
    expect(parsePurityToKarat("75%")).toBe(18);
    expect(parsePurityToKarat("99.9%")).toBe(24);
    expect(parsePurityToKarat("37.5%")).toBe(9);
  });

  it("parses karat labels, plain numbers, and permille values", () => {
    expect(parsePurityToKarat("17K")).toBe(17);
    expect(parsePurityToKarat("22 Karat")).toBe(22);
    expect(parsePurityToKarat("750")).toBe(18);
    expect(parsePurityToKarat("")).toBeNull();
    expect(parsePurityToKarat(null)).toBeNull();
  });

  it("formats purity into short or long karat strings with fallback", () => {
    expect(formatPurityKarat("70%", "short")).toBe("17K");
    expect(formatPurityKarat("70%", "long")).toBe("17 Karat");
    expect(formatPurityKarat(null, "short", 24)).toBe("24K");
    expect(formatPurityKarat("custom", "short")).toBe("custom");
  });
});
