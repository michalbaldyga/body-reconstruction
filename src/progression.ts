import {
  completedSets,
  day,
  painValue,
  type PainLog,
  type Session,
} from "./domain";
export type WeightPoint = {
  id: string;
  date: string;
  at: string;
  weight: number;
  sets: { weight: number; reps: number }[];
};
export function weightSeries(
  sessions: Session[],
  exerciseId: string,
): WeightPoint[] {
  return sessions
    .filter((s) => s.ended)
    .flatMap((s) => {
      const rows = completedSets(s).filter(
        (row) => row.exerciseId === exerciseId && row.reps > 0,
      );
      if (!rows.length) return [];
      return [
        {
          id: s.id,
          date: day(s.started),
          at: s.started,
          weight: Math.max(...rows.map((row) => row.weight)),
          sets: rows.map((row) => ({ weight: row.weight, reps: row.reps })),
        },
      ];
    })
    .sort((a, b) => a.at.localeCompare(b.at));
}
export function areaPainSeries(logs: PainLog[], areaId: number) {
  return logs
    .flatMap((log) => {
      const value = painValue(log, areaId);
      return value === undefined ? [] : [{ ...log, value }];
    })
    .sort((a, b) => a.at.localeCompare(b.at));
}
// Calendar days use local date keys in both diaries, including across DST changes.
export const chartDay = (date: string) => Date.parse(date + "T00:00:00Z");
