import { getAnalytics, isSupported, logEvent, type Analytics } from "firebase/analytics";
import { app, firebaseConfig } from "./firebase";

/** 設定裡若還沒有 measurementId，就不上報。 */
export function measurementId(): string {
  const id = (firebaseConfig as { measurementId?: string }).measurementId;
  return typeof id === "string" ? id.trim() : "";
}

let ready: Analytics | null = null;
const queued: { name: string; params?: Record<string, string | number> }[] = [];

export function startAnalytics(): void {
  const id = measurementId();
  if (!id.startsWith("G-") || typeof window === "undefined") return;
  void isSupported().then((ok) => {
    if (!ok || ready) return;
    ready = getAnalytics(app);
    for (const ev of queued.splice(0)) logEvent(ready, ev.name, ev.params);
  }).catch(() => undefined);
}

export function track(name: string, params?: Record<string, string | number>): void {
  if (!measurementId().startsWith("G-")) return;
  if (ready) logEvent(ready, name, params);
  else queued.push({ name, params });
}
