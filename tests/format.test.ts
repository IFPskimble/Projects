import { describe, expect, it } from "vitest";
import { money, parseNumber, roundCents } from "../src/lib/format";

describe("parseNumber", () => {
  it("reads currency, percents, commas, and signs", () => {
    expect(parseNumber("$1,250.50")).toBe(1250.5);
    expect(parseNumber("8%")).toBe(8);
    expect(parseNumber("-8")).toBe(-8);
    expect(parseNumber("  3,000 ")).toBe(3000);
  });

  it("rejects blank and non-numeric text", () => {
    expect(parseNumber("")).toBeNull();
    expect(parseNumber("-")).toBeNull();
    expect(parseNumber("abc")).toBeNull();
  });
});

describe("money formatting", () => {
  it("formats dollars and cents", () => {
    expect(money(1562.5, 2)).toBe("$1,562.50");
    expect(money(267_500, 0)).toBe("$267,500");
    expect(money(-20, 0)).toBe("-$20");
    expect(roundCents(10.126)).toBe(10.13);
    expect(roundCents(10.124)).toBe(10.12);
  });
});
