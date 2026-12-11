import { describe, expect, it } from "vitest";
import { promoterParam, withPromoter } from "./promoter-link";

describe("promoterParam", () => {
  it("reads and uppercases a valid code", () => {
    expect(promoterParam(" ana-23 ")).toBe("ANA-23");
    expect(promoterParam(["beto", "x"])).toBe("BETO");
  });

  it("ignores missing or odd values", () => {
    expect(promoterParam(undefined)).toBeNull();
    expect(promoterParam("")).toBeNull();
    expect(promoterParam("a b")).toBeNull();
    expect(promoterParam("<script>")).toBeNull();
  });
});

describe("withPromoter", () => {
  it("adds the code to a link", () => {
    expect(withPromoter("/checkout/4", "ANA")).toBe("/checkout/4?rp=ANA");
    expect(withPromoter("/events/4?x=1", "ANA")).toBe("/events/4?x=1&rp=ANA");
  });

  it("leaves the link alone without a code", () => {
    expect(withPromoter("/checkout/4", null)).toBe("/checkout/4");
  });
});
