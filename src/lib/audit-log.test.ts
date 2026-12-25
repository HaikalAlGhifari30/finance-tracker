import { describe, it, expect, vi } from "vitest";

vi.mock("@/db", () => ({ db: {} }));

import { serializeAuditMetadata, parseAuditMetadata } from "./audit-log";

describe("audit-log metadata helpers", () => {
  it("serializes non-empty metadata objects and returns null for empty input", () => {
    expect(serializeAuditMetadata(null)).toBeNull();
    expect(serializeAuditMetadata({})).toBeNull();
    expect(serializeAuditMetadata({ amount: 50000, type: "EXPENSE" })).toBe(
      '{"amount":50000,"type":"EXPENSE"}'
    );
  });

  it("parses valid JSON object metadata and returns null for invalid or non-object JSON", () => {
    expect(parseAuditMetadata(null)).toBeNull();
    expect(parseAuditMetadata("not-json")).toBeNull();
    expect(parseAuditMetadata("[1,2,3]")).toBeNull();
    expect(parseAuditMetadata('{"amount":50000,"note":"kopi"}')).toEqual({
      amount: 50000,
      note: "kopi",
    });
  });
});
