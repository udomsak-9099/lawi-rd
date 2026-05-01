import { describe, it, expect } from "vitest";
import { cpm, pertExpected, pertVariance } from "./cpm";

describe("PERT", () => {
  it("expected duration follows (o + 4m + p) / 6", () => {
    expect(pertExpected(2, 4, 12)).toBeCloseTo(5, 5);
  });
  it("variance follows ((p - o) / 6)^2", () => {
    expect(pertVariance(2, 12)).toBeCloseTo(2.7777, 3);
  });
});

describe("CPM textbook 5-task graph", () => {
  // A(3) -> C(2) -> E(4)
  // A(3) -> B(4) -> D(5) -> E(4)
  const tasks = [
    { id: "A", duration: 3 },
    { id: "B", duration: 4 },
    { id: "C", duration: 2 },
    { id: "D", duration: 5 },
    { id: "E", duration: 4 },
  ];
  const deps = [
    { from: "A", to: "B", type: "FS" as const, lag: 0 },
    { from: "A", to: "C", type: "FS" as const, lag: 0 },
    { from: "B", to: "D", type: "FS" as const, lag: 0 },
    { from: "C", to: "E", type: "FS" as const, lag: 0 },
    { from: "D", to: "E", type: "FS" as const, lag: 0 },
  ];
  const r = cpm(tasks, deps);

  it("computes correct early start/finish", () => {
    expect(r.get("A")!.ef).toBe(3);
    expect(r.get("B")!.ef).toBe(7);
    expect(r.get("D")!.ef).toBe(12);
    expect(r.get("E")!.ef).toBe(16);
  });

  it("critical path = A,B,D,E (16 days)", () => {
    expect(r.get("A")!.isCritical).toBe(true);
    expect(r.get("B")!.isCritical).toBe(true);
    expect(r.get("D")!.isCritical).toBe(true);
    expect(r.get("E")!.isCritical).toBe(true);
    expect(r.get("C")!.isCritical).toBe(false);
    expect(r.get("C")!.totalFloat).toBe(7);
  });
});
