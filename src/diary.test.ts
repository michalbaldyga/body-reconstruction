import { it, expect } from "vitest";
import { assessedPain } from "./diary";
it("saves assessed areas, keeps zero distinct from missing, preserves hidden prior measurements", () => {
  expect(assessedPain([0, 1, 2], { 0: "0", 1: "", 2: "4" })).toEqual({
    siteIds: [0, 2],
    values: [0, 4],
  });
  expect(() => assessedPain([0, 1], { 0: "", 1: "" })).toThrow(/przynajmniej/);
  const prior = {
    id: "old",
    date: "2026-01-01",
    at: "2026-01-01T08:00:00Z",
    siteIds: [0, 1, 2],
    values: [2, 4, 6],
    context: "",
    note: "",
  };
  expect(assessedPain([0, 1], { 0: "0", 1: "" }, prior)).toEqual({
    siteIds: [0, 2],
    values: [0, 6],
  });
  expect(() => assessedPain([0], { 0: "11" })).toThrow();
});
