import { describe, expect, it } from "vitest";
import { botAct, mulberry, newGame, settle } from "../logic/engine";
import { buildHandRecord, claimHandWrite, handKey, releaseHandWrite, taipeiDate } from "./records";

describe("對局紀錄", () => {
  it("台北日期用 YYYY-MM-DD", () => {
    expect(taipeiDate(Date.UTC(2026, 11, 16, 15, 0, 0))).toBe("2026-12-16");
    expect(taipeiDate(Date.UTC(2026, 11, 16, 16, 30, 0))).toBe("2026-12-17");
  });

  it("打完一手只組成一筆小紀錄，同一手不會再寫", () => {
    let g = newGame(mulberry(7), 0, { humans: [], names: ["春", "夏", "秋", "冬"] });
    let guard = 0;
    while (g.phase !== "end") {
      const next = botAct(g);
      if (!next) throw new Error("牌局卡住");
      g = next;
      if (++guard > 800) throw new Error("超過步數");
    }
    expect(g.result).toBeTruthy();
    const settlement = settle(g, 0, 50, 20);
    const rec = buildHandRecord({
      room: "AB3K",
      base: 50,
      per: 20,
      seats: [
        { n: "春", b: false, u: "uid-spring" },
        { n: "夏", b: true, u: "" },
        { n: "秋", b: true, u: "" },
        { n: "冬", b: true, u: "" },
      ],
      result: g.result!,
      settlement,
      now: 1_700_000_000_000,
    });
    expect(rec.seats).toHaveLength(4);
    expect(rec.pts.reduce((a, b) => a + b, 0)).toBe(0);
    expect(rec.room).toBe("AB3K");
    expect(["ron", "tsumo", "rob", "draw"]).toContain(rec.how);
    if (rec.how === "draw") expect(rec.win).toBe(-1);
    if (rec.how === "tsumo") {
      expect(rec.self).toBe(true);
      expect(rec.from).toBe(-1);
    }
    const bytes = new TextEncoder().encode(JSON.stringify(rec)).length;
    expect(bytes).toBeLessThan(600);
    const key = handKey(rec.room, 1, rec.win, rec.from, rec.pts);
    expect(claimHandWrite(key)).toBe(true);
    expect(claimHandWrite(key)).toBe(false);
    releaseHandWrite(key);
    expect(claimHandWrite(key)).toBe(true);
    releaseHandWrite(key);
  });
});
