import { describe, expect, it } from "vitest";
import { shareUrl } from "./firebase";

describe("邀請連結", () => {
  it("Firebase Hosting 用網站根路徑", () => {
    expect(shareUrl("AB3K", "https://kajiang.web.app", "/")).toBe("https://kajiang.web.app/?room=AB3K");
    expect(shareUrl("AB3K", "https://kajiang.firebaseapp.com", "/")).toBe("https://kajiang.firebaseapp.com/?room=AB3K");
  });

  it("GitHub Pages 仍帶 /KAJIANG/", () => {
    expect(shareUrl("AB3K", "https://hsuyujung.github.io", "/KAJIANG/")).toBe("https://hsuyujung.github.io/KAJIANG/?room=AB3K");
  });
});
