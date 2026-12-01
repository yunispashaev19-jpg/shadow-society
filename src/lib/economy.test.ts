import { describe, expect, it } from "vitest";
import { COIN_PACKS, MIN_STAKE_COINS, MAX_STAKE_COINS, REWARDED_VIDEO_COINS, findPack } from "./economy";

describe("coin economy", () => {
  it("stake ranges from 1,000 to 50,000,000 coins", () => {
    expect(MIN_STAKE_COINS).toBe(1_000);
    expect(MAX_STAKE_COINS).toBe(50_000_000);
  });
  it("rewarded video grants 1450 coins", () => expect(REWARDED_VIDEO_COINS).toBe(1450));
  it("pack prices match the price list", () => {
    expect(COIN_PACKS.map((p) => [p.coins, p.cents])).toEqual([
      [10000, 100], [35000, 350], [110000, 1100], [385000, 3850], [1200000, 12000], [4150000, 41500],
    ]);
  });
  it("unknown packs are rejected", () => expect(findPack("pack_free")).toBeUndefined());
});
