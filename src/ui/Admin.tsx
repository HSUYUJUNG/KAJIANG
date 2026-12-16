import { useEffect, useState } from "react";
import { GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";
import { get } from "firebase/database";
import { auth, db, onAuthStateChanged, ref } from "../net/firebase";
import { taipeiDate, type HandRecord } from "../net/records";

type Row = HandRecord & { id: string; day: string };

function dayOffset(today: string, days: number): string {
  const t = Date.parse(`${today}T12:00:00+08:00`) + days * 86_400_000;
  return taipeiDate(t);
}

function money(n: number): string {
  return n > 0 ? `+${n}` : String(n);
}

function howText(rec: HandRecord): string {
  if (rec.how === "draw" || rec.win < 0) return "流局";
  const name = rec.seats[rec.win]?.n || `座位${rec.win + 1}`;
  if (rec.how === "tsumo" || rec.self) return `${name} 自摸`;
  if (rec.how === "rob") return `${name} 搶槓`;
  const from = rec.from >= 0 ? rec.seats[rec.from]?.n || `座位${rec.from + 1}` : "";
  return from ? `${name} 胡，${from} 放槍` : `${name} 胡`;
}

function sampleRows(today: string): Row[] {
  const yday = dayOffset(today, -1);
  const base = { base: 50, per: 20, tai: 3, breakdown: "門清自摸 3" };
  return [
    {
      ...base,
      id: "sample-a",
      day: today,
      ts: Date.parse(`${today}T21:10:00+08:00`),
      room: "AB3K",
      seats: [
        { n: "春", b: false, u: "player-spring" },
        { n: "夏", b: false, u: "player-summer" },
        { n: "電腦", b: true, u: "" },
        { n: "電腦", b: true, u: "" },
      ],
      win: 0, self: true, from: -1, how: "tsumo",
      pts: [330, -110, -110, -110],
    },
    {
      ...base,
      id: "sample-b",
      day: today,
      ts: Date.parse(`${today}T20:02:00+08:00`),
      room: "K7NP",
      tai: 1,
      breakdown: "自摸 1",
      seats: [
        { n: "秋", b: false, u: "player-autumn" },
        { n: "冬", b: false, u: "player-winter" },
        { n: "春", b: false, u: "player-spring" },
        { n: "電腦", b: true, u: "" },
      ],
      win: 2, self: false, from: 0, how: "ron",
      pts: [-70, 0, 70, 0],
    },
    {
      id: "sample-c",
      day: yday,
      ts: Date.parse(`${yday}T23:40:00+08:00`),
      room: "solo",
      base: 30, per: 10, tai: 0, breakdown: "",
      seats: [
        { n: "你", b: false, u: "player-spring" },
        { n: "下家", b: true, u: "" },
        { n: "對家", b: true, u: "" },
        { n: "上家", b: true, u: "" },
      ],
      win: -1, self: false, from: -1, how: "draw",
      pts: [0, 0, 0, 0],
    },
  ];
}

function people(rows: Row[]): number {
  const ids = new Set<string>();
  for (const row of rows) for (const s of row.seats) if (!s.b && s.u) ids.add(s.u);
  return ids.size;
}

export function Admin(props: { sample?: boolean }) {
  const today = taipeiDate(Date.now());
  const [email, setEmail] = useState<string | null>(auth.currentUser?.email ?? null);
  const [rows, setRows] = useState<Row[]>(props.sample ? sampleRows(today) : []);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<Row | null>(null);

  useEffect(() => onAuthStateChanged(auth, (user) => setEmail(user?.email ?? null)), []);

  useEffect(() => {
    if (props.sample) {
      setRows(sampleRows(today));
      return;
    }
    if (!email) return;
    let stop = false;
    setBusy(true);
    setErr("");
    const days = [0, -1, -2, -3, -4, -5, -6].map((n) => dayOffset(today, n));
    void Promise.all(days.map(async (day) => {
      const snap = await get(ref(db, `records/${day}`));
      const val = snap.val() as Record<string, HandRecord> | null;
      if (!val) return [];
      return Object.entries(val).map(([id, rec]) => ({ ...rec, id, day }));
    })).then((groups) => {
      if (stop) return;
      const all = groups.flat().sort((a, b) => (b.ts || 0) - (a.ts || 0));
      setRows(all);
    }).catch(() => {
      if (!stop) setErr("讀不到紀錄。請用房主的 Google 帳號登入，並確認資料庫規則已發布。");
    }).finally(() => { if (!stop) setBusy(false); });
    return () => { stop = true; };
  }, [email, props.sample, today]);

  const todayRows = rows.filter((r) => r.day === today);
  const signIn = () => {
    setErr("");
    void signInWithPopup(auth, new GoogleAuthProvider()).catch(() => setErr("Google 登入沒有完成。"));
  };

  return (
    <div className="app">
      <header className="top">
        <div className="brand"><h1>KAJIANG</h1></div>
        {email && !props.sample ? <button className="btn quiet" onClick={() => void signOut(auth)}>登出</button> : null}
      </header>
      <div className="stack">
        <section className="card stack">
          <h2 className="admin-h">測試紀錄</h2>
          <p className="muted">{props.sample ? "這是範例資料，用來預覽版面。" : "只有房主的 Google 帳號可以看。"}</p>
          {!props.sample && !email ? <button className="btn primary" onClick={signIn}>用 Google 登入</button> : null}
          {err ? <p className="err">{err}</p> : null}
        </section>
        {(props.sample || email) && !picked ? (
          <>
            <section className="stats">
              <div className="card stat"><b>{todayRows.length}</b><span>今天幾手</span></div>
              <div className="card stat"><b>{rows.length}</b><span>近七天幾手</span></div>
              <div className="card stat"><b>{people(todayRows)}</b><span>今天幾人</span></div>
              <div className="card stat"><b>{people(rows)}</b><span>近七天幾人</span></div>
            </section>
            <section className="card stack">
              <h2 className="admin-h">最近的牌局</h2>
              {busy ? <p className="muted">讀取中…</p> : null}
              {!busy && rows.length === 0 ? <p className="muted">這幾天還沒有紀錄。</p> : null}
              {rows.slice(0, 40).map((row) => (
                <button key={row.id} className="hand-row" onClick={() => setPicked(row)}>
                  <span>{howText(row)}</span>
                  <span className="muted">{row.room} · {row.tai ? `${row.tai} 台` : "無台"} · {row.day.slice(5)}</span>
                </button>
              ))}
            </section>
          </>
        ) : null}
        {picked ? (
          <section className="card stack">
            <button className="btn" onClick={() => setPicked(null)}>回列表</button>
            <h2 className="admin-h">{howText(picked)}</h2>
            <p className="muted">{picked.day} · 房間 {picked.room} · 底 {picked.base}／每台 {picked.per}</p>
            <p>{picked.tai ? `${picked.tai} 台` : "沒有台"}{picked.breakdown ? `：${picked.breakdown}` : ""}</p>
            <table>
              <tbody>
                {picked.seats.map((s, i) => (
                  <tr key={i}>
                    <td>{s.n || (s.b ? "電腦" : "玩家")}{s.b && s.n && s.n !== "電腦" ? "（電腦）" : ""}</td>
                    <td className="num">{money(picked.pts[i] || 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ) : null}
      </div>
    </div>
  );
}
