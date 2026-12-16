import { describe, expect, it } from "vitest";
import { botAct, makeGame, mulberry, newGame, settle } from "../logic/engine";
import { buildHandRecord, claimHandWrite, handKey, releaseHandWrite, taipeiDate } from "./records";

function seqHand(): number[] {
  return [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 17, 17];
}

const seats = [
  { n: "春", b: false, u: "spring" },
  { n: "夏", b: false, u: "summer" },
  { n: "秋", b: true, u: "" },
  { n: "冬", b: true, u: "" },
];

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

  it("自摸和放槍都抄牌桌結算，底 50、每台 20", () => {
    const hand = seqHand();
    const g = makeGame({
      hands: [hand, [1], [1], [1]],
      dealer: 1,
      calls: 2,
      discardCount: 8,
      draws: [4, 3, 3, 3],
      wall: new Array(24).fill(0),
    });
    g.phase = "end";
    g.result = { kind: "tsumo", winner: 0, from: -1, tile: 17 };
    const selfDraw = settle(g, 0, 50, 20);
    expect(selfDraw.items.map((item) => `${item.name}${item.tai}`).join("、")).toBe("門清自摸3、獨聽1");
    expect(selfDraw.handTai).toBe(4);
    // 閒家付 50+4×20＝130。莊家（座位 1）再加莊家台 1，付 50+5×20＝150。
    expect(selfDraw.deltas).toEqual([410, -150, -130, -130]);
    const selfRec = buildHandRecord({
      room: "AB3K", base: 50, per: 20, seats, result: g.result, settlement: selfDraw, now: 1,
    });
    expect(selfRec.tai).toBe(selfDraw.handTai);
    expect(selfRec.breakdown).toBe("門清自摸 3、獨聽 1");
    expect(selfRec.self).toBe(true);
    expect(selfRec.pts).toEqual([...selfDraw.deltas]);
    expect(selfRec.pts).toEqual([410, -150, -130, -130]);

    g.dealer = 3;
    g.result = { kind: "ron", winner: 0, from: 1, tile: 17 };
    const discard = settle(g, 0, 50, 20);
    expect(discard.handTai).toBe(2);
    expect(discard.items.map((item) => `${item.name}${item.tai}`).join("、")).toBe("門清1、獨聽1");
    // 放槍者不是莊、胡的也不是莊，這一筆沒有莊家台：50+2×20＝90。
    expect(discard.deltas).toEqual([90, -90, 0, 0]);
    const ronRec = buildHandRecord({
      room: "AB3K", base: 50, per: 20, seats, result: g.result, settlement: discard, now: 2,
    });
    expect(ronRec.tai).toBe(2);
    expect(ronRec.self).toBe(false);
    expect(ronRec.from).toBe(1);
    expect(ronRec.how).toBe("ron");
    expect(ronRec.pts).toEqual(discard.deltas);

    const planted = { ...discard, deltas: [999, -999, 0, 0], handTai: 1, items: discard.items, payments: discard.payments };
    const copied = buildHandRecord({
      room: "AB3K", base: 50, per: 20, seats, result: g.result!, settlement: planted, now: 3,
    });
    expect(copied.pts).toEqual([999, -999, 0, 0]);
  });
});
