import { describe, expect, it } from "vitest";
import { normalizeSettings, splitPot } from "./engine";
describe("stakes", () => {
  it("clamps stake to 1,000..50,000,000", () => {
    expect(normalizeSettings({ stakeCoins: 10 }, 6).stakeCoins).toBe(1_000);
    expect(normalizeSettings({ stakeCoins: 9e9 }, 6).stakeCoins).toBe(50_000_000);
  });
  it("winners split the pot", () => expect(splitPot(1_000, 6, 4)).toBe(1_500));
});
