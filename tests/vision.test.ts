import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { denomination, printedNoteValue } from "../frontend/src/vision";
import { obstacleTracker } from "../frontend/src/tracking";

const values = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000];
describe("Indian currency", () => {
  const refs = JSON.parse(
    readFileSync(
      new URL("../frontend/public/vision/banknotes.json", import.meta.url),
      "utf8",
    ),
  ) as { amount: string; points: number[][]; bits: number[] }[];
  it.each(values)(
    "ships two populated reference designs and parses text for ₹%i",
    (value) => {
      const sides = refs.filter((r) => r.amount === String(value));
      expect(sides.length).toBeGreaterThanOrEqual(2);
      for (const side of sides) {
        expect(side.points.length).toBeGreaterThan(10);
        expect(side.bits.length).toBe(side.points.length * 8);
      }
      expect(denomination("Reserve Bank of India " + value + " rupees")).toBe(
        String(value),
      );
    },
  );
  it("reads written amounts and requires independent evidence on a reverse side", () => {
    expect(printedNoteValue("Reserve Bank of India TWO HUNDRED RUPEES", 65)).toBe("200");
    expect(printedNoteValue("₹50 FIFTY RUPEES", 61)).toBe("50");
    expect(printedNoteValue("FIFTY RUPEES", 61)).toBeNull();
    expect(printedNoteValue("Reserve Bank of India ₹20 FIFTY RUPEES", 80)).toBeNull();
  });
  it("rejects ambiguous amounts and unrelated numbers", () => {
    expect(denomination("100 and 500 rupees")).toBeNull();
    expect(denomination("page 50")).toBeNull();
    expect(denomination("₹ ५०")).toBe("50");
  });
});
describe("camera tracking", () => {
  it("keeps separate IDs when two objects of the same class change detection order", () => {
    const track = obstacleTracker();
    const chair = (x: number) => ({ class: "chair", score: 0.9, bbox: [x, 10, 15, 20] as [number, number, number, number] });
    const [left, right] = track([chair(10), chair(60)], 100, 100);
    expect(track([chair(58), chair(12)], 100, 100).map(item => item.id)).toEqual([right!.id, left!.id]);
  });
  it("keeps IDs during movement and discards lost tracks", () => {
    const update = obstacleTracker();
    const item = (x: number, w: number) => ({
      class: "chair",
      score: 0.95,
      bbox: [x, 10, w, w] as [number, number, number, number],
    });
    const a = update([item(10, 30)], 100, 100)[0]!;
    const b = update([item(15, 35)], 100, 100)[0]!;
    expect(b.id).toBe(a.id);
    expect(b.approaching).toBe(true);
    expect(update([], 100, 100)).toEqual([]);
    expect(update([item(15, 35)], 100, 100)[0]?.id).not.toBe(a.id);
  });
});

import { labelField, speechLines } from "../frontend/src/reading";
it("preserves decimal prices and dotted dates during spoken reading", () => {
  expect(speechLines("Price ₹19.50.\nExpiry 12.2027")).toEqual([
    "Price ₹19.50.",
    "Expiry 12.2027",
  ]);
  expect(labelField("MRP ₹19.50", "price")).toBe("MRP ₹19.50");
  expect(labelField("Expiry 12.2027", "expiry")).toBe("Expiry 12.2027");
});
