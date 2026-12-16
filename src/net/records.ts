import { push, set } from "firebase/database";
import type { Result, Settlement } from "../logic/engine";
import { db, ensureUser, ref, serverTimestamp } from "./firebase";

export interface RecordSeat {
  n: string;
  b: boolean;
  u: string;
}

/** 一手結束寫進 records/{日期}/{id}。欄位縮短，整筆大約半 KB。 */
export interface HandRecord {
  ts: number;
  room: string;
  base: number;
  per: number;
  seats: RecordSeat[];
  win: number;
  self: boolean;
  from: number;
  how: "ron" | "tsumo" | "rob" | "draw";
  tai: number;
  breakdown: string;
  pts: number[];
}

const seen = new Set<string>();

export function taipeiDate(now: number): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(now));
}

export function handKey(room: string, played: number, win: number, from: number, pts: number[]): string {
  return `${room}:${played}:${win}:${from}:${pts.join(",")}`;
}

/** 同一手只寫一次。寫入失敗時放掉，讓稍後可以再試。 */
export function claimHandWrite(key: string): boolean {
  if (seen.has(key)) return false;
  seen.add(key);
  return true;
}

export function releaseHandWrite(key: string): void {
  seen.delete(key);
}

export function buildHandRecord(input: {
  room: string;
  base: number;
  per: number;
  seats: RecordSeat[];
  result: Result;
  settlement: Settlement;
  now?: number;
}): HandRecord {
  const r = input.result;
  const draw = r.kind === "draw" || r.winner < 0;
  const items = input.settlement.items.map((item) => `${item.name} ${item.tai}`).join("、").slice(0, 180);
  const pts = [0, 1, 2, 3].map((i) => input.settlement.deltas[i] || 0);
  return {
    ts: input.now ?? Date.now(),
    room: input.room.slice(0, 8),
    base: input.base,
    per: input.per,
    seats: [0, 1, 2, 3].map((i) => {
      const s = input.seats[i] ?? { n: "", b: true, u: "" };
      return { n: String(s.n || "").slice(0, 8), b: !!s.b, u: s.b ? "" : String(s.u || "").slice(0, 128) };
    }),
    win: draw ? -1 : r.winner,
    self: r.kind === "tsumo",
    from: r.kind === "ron" || r.kind === "rob" ? r.from : -1,
    how: r.kind,
    tai: input.settlement.handTai || 0,
    breakdown: items,
    pts,
  };
}

export async function publishHand(input: {
  room: string;
  played: number;
  base: number;
  per: number;
  seats: RecordSeat[];
  result: Result;
  settlement: Settlement;
}): Promise<void> {
  const user = await ensureUser();
  const seats = input.seats.map((s) => (s.b || s.u ? s : { ...s, u: user.uid }));
  const rec = buildHandRecord({ ...input, seats });
  const key = handKey(input.room, input.played, rec.win, rec.from, rec.pts);
  if (!claimHandWrite(key)) return;
  try {
    const day = taipeiDate(Date.now());
    await set(push(ref(db, `records/${day}`)), { ...rec, ts: serverTimestamp() });
  } catch (err) {
    releaseHandWrite(key);
    throw err;
  }
}
