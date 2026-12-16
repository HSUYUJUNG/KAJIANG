import { describe, expect, it } from "vitest";
import { measurementId, startAnalytics } from "./analytics";

describe("Analytics", () => {
  it("讀得到已填的評估 ID，而且在沒有瀏覽器時不會丟出例外", () => {
    expect(measurementId()).toBe("G-QH0148KN3X");
    expect(() => startAnalytics()).not.toThrow();
  });
});
