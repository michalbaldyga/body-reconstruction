import { it, expect } from "vitest";
import { newSession, defaultTemplate, type PainLog } from "./domain";
import { weightSeries, areaPainSeries, chartDay } from "./progression";
it("ciężar uwzględnia wyłącznie wykonane serie zakończonych sesji i zachowuje zero", () => {
  const s = newSession({}, "2026-10-24T10:00:00Z", defaultTemplate());
  s.ended = "2026-10-24T11:00:00Z";
  s.sets = s.sets.map((row) => ({
    ...row,
    weight: row.index === 2 ? 100 : row.index === 1 ? 30 : 0,
    done: row.index !== 2,
  }));
  expect(weightSeries([s], "rdl")[0].weight).toBe(30);
  expect(weightSeries([{ ...s, ended: undefined }], "rdl")).toHaveLength(0);
  const zero = { ...s, sets: s.sets.map((row) => ({ ...row, weight: 0 })) };
  expect(weightSeries([zero], "rdl")[0].weight).toBe(0);
  expect(weightSeries([s], "leg-press")).toHaveLength(0);
});
it("ból i obciążenie zachowują niezależne daty; brak pomiaru nie staje się zerem", () => {
  const logs: PainLog[] = [
    {
      id: "a",
      date: "2026-10-25",
      at: "2026-10-25T07:00:00Z",
      siteIds: [1],
      values: [0],
      context: "poranek",
      note: "",
    },
    {
      id: "b",
      date: "2026-10-26",
      at: "2026-10-26T07:00:00Z",
      siteIds: [0],
      values: [3],
      context: "spacer",
      note: "",
    },
  ];
  expect(areaPainSeries(logs, 1).map((p) => [p.date, p.value])).toEqual([
    ["2026-10-25", 0],
  ]);
  expect(chartDay("2026-10-26") - chartDay("2026-10-25")).toBe(86400000);
});
