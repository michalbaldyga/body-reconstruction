export type TimerSettings = {
  prepare: number;
  move1: number;
  hold: number;
  move2: number;
  reps: number;
  sets: number;
  rest: number;
  sound: boolean;
  unilateral: boolean;
  sideRest: number;
};
export const timerDefaults: TimerSettings = {
  prepare: 5,
  move1: 3,
  hold: 1,
  move2: 3,
  reps: 8,
  sets: 3,
  rest: 90,
  sound: true,
  unilateral: false,
  sideRest: 10,
};
export const timerFields = [
  ["prepare", "Czas przygotowania", 0, 3600],
  ["move1", "Ruch 1", 0, 3600],
  ["hold", "Zatrzymanie", 0, 3600],
  ["move2", "Ruch 2", 0, 3600],
  ["reps", "Powtórzenia w serii", 1, 100],
  ["sets", "Liczba serii", 1, 100],
  ["sideRest", "Przerwa na zmianę strony", 0, 3600],
  ["rest", "Przerwa między seriami", 0, 3600],
] as const;
export function validTimer(s: TimerSettings) {
  return (
    timerFields.every(
      ([key, , min, max]) =>
        Number.isInteger(s[key]) && s[key] >= min && s[key] <= max,
    ) &&
    s.move1 + s.hold + s.move2 > 0 &&
    typeof s.sound === "boolean" &&
    typeof s.unilateral === "boolean"
  );
}
export function totalSeconds(s: TimerSettings) {
  return (
    s.prepare +
    (s.move1 + s.hold + s.move2) * s.reps * s.sets * (s.unilateral ? 2 : 1) +
    (s.unilateral ? s.sideRest * s.sets : 0) +
    s.rest * (s.sets - 1)
  );
}
export function timerPosition(s: TimerSettings, elapsed: number) {
  const total = totalSeconds(s);
  let t = Math.max(0, elapsed);
  if (t >= total)
    return {
      phase: "Koniec",
      kind: "done",
      remaining: 0,
      set: s.sets,
      rep: s.reps,
      side: s.unilateral ? 2 : 1,
    };
  if (t < s.prepare)
    return {
      phase: "Przygotowanie",
      kind: "prepare",
      remaining: Math.ceil(s.prepare - t),
      set: 1,
      rep: 1,
      side: 1,
    };
  t -= s.prepare;
  const repTime = s.move1 + s.hold + s.move2;
  const workTime = repTime * s.reps;
  const blockTime =
    workTime * (s.unilateral ? 2 : 1) +
    (s.unilateral ? s.sideRest : 0) +
    s.rest;
  const set = Math.floor(t / blockTime) + 1;
  t %= blockTime;
  let side = 1;
  if (s.unilateral && t >= workTime) {
    if (t < workTime + s.sideRest)
      return {
        phase: "Zmiana strony",
        kind: "switch",
        remaining: Math.ceil(workTime + s.sideRest - t),
        set,
        rep: s.reps,
        side: 1,
      };
    t -= workTime + s.sideRest;
    side = 2;
  }
  if (t >= workTime)
    return {
      phase: "Przerwa",
      kind: "rest",
      remaining: Math.ceil(workTime + s.rest - t),
      set,
      rep: s.reps,
      side,
    };
  const rep = Math.floor(t / repTime) + 1;
  t %= repTime;
  for (const [phase, kind, duration] of [
    ["Ruch 1", "move1", s.move1],
    ["Zatrzymanie", "hold", s.hold],
    ["Ruch 2", "move2", s.move2],
  ] as const) {
    if (t < duration)
      return {
        phase,
        kind,
        remaining: Math.ceil(duration - t),
        set,
        rep,
        side,
      };
    t -= duration;
  }
  throw new Error("Nieprawidłowy czas zegara");
}
export function formatTimer(seconds: number) {
  return `${Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0")}:${Math.ceil(seconds % 60)
    .toString()
    .padStart(2, "0")}`;
}
