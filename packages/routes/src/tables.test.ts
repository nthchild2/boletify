import { describe, expect, it } from "vitest";
import { isTableTier, tableTierDetail } from "./tables";

describe("tableTierDetail", () => {
  it("is empty for a general tier", () => {
    expect(tableTierDetail({ kind: "general", seats: 6 })).toBe("");
    expect(tableTierDetail({})).toBe("");
  });

  it("names the seats and the minimum spend", () => {
    expect(tableTierDetail({ kind: "table", seats: 6, minimumSpend: 300000 })).toBe(
      "Mesa para 6 · consumo mínimo $3,000 MXN",
    );
  });

  it("leaves out a missing minimum spend", () => {
    expect(tableTierDetail({ kind: "table", seats: 4, minimumSpend: 0 })).toBe("Mesa para 4");
    expect(tableTierDetail({ kind: "table" })).toBe("Mesa");
  });

  it("knows a table tier", () => {
    expect(isTableTier({ kind: "table" })).toBe(true);
    expect(isTableTier({ kind: null })).toBe(false);
  });
});
