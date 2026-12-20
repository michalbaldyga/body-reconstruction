import { describe, it, expect } from "vitest";
import {
  defaultTemplate,
  newSession,
  sessionPlan,
  sessionSchema,
  visibleSets,
  updatePairedSet,
  backupSchema,
  defaultProfile,
  withPreviousDoses,
} from "./domain";
import {
  addSessionExercise,
  removeSessionExercise,
  moveSessionExercise,
  addSessionSet,
  removeSessionSet,
  finishSession,
  previousExercise,
} from "./training";
const create = () => newSession({}, "2026-10-01T10:00:00Z", defaultTemplate());
describe("zmiany w trakcie treningu", () => {
  it("dodaje i usuwa pary serii, zachowuje inne wartości i numeruje serie ponownie", () => {
    const s = updatePairedSet(create(), visibleSets(create())[1], {
      weight: 12.5,
      reps: 9,
      done: true,
    });
    const added = addSessionSet(s, "calf");
    expect(added.sets.filter((r) => r.exerciseId === "calf")).toHaveLength(8);
    expect(
      added.sets
        .filter((r) => r.exerciseId === "calf" && r.index === 3)
        .every((r) => !r.done),
    ).toBe(true);
    const removed = removeSessionSet(added, "calf", 0);
    expect(
      removed.sets.filter((r) => r.exerciseId === "calf" && r.index === 0),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          side: "L",
          weight: 12.5,
          reps: 9,
          done: true,
        }),
        expect.objectContaining({
          side: "P",
          weight: 12.5,
          reps: 9,
          done: true,
        }),
      ]),
    );
    expect(sessionSchema.safeParse(removed).success).toBe(true);
    expect(removed.sets.filter((r) => r.exerciseId !== "calf")).toEqual(
      s.sets.filter((r) => r.exerciseId !== "calf"),
    );
    let maximum = s;
    for (let i = 0; i < 15; i++) maximum = addSessionSet(maximum, "calf");
    expect(sessionPlan(maximum)[0].sets).toBe(10);
    let minimum = s;
    for (let i = 0; i < 5; i++) minimum = removeSessionSet(minimum, "calf", 0);
    expect(sessionPlan(minimum)[0].sets).toBe(1);
  });
  it("dodaje ćwiczenie z neutralnym ciężarem, zmienia kolejność i chroni ostatnie ćwiczenie", () => {
    const s = create();
    const added = addSessionExercise(s, "leg-press");
    const moved = moveSessionExercise(added, "leg-press", -1);
    expect(sessionPlan(moved).at(-2)!.exerciseId).toBe("leg-press");
    expect(moved.sets.filter((r) => r.exerciseId === "leg-press")).toHaveLength(
      3,
    );
    expect(
      moved.sets
        .filter((r) => r.exerciseId === "leg-press")
        .every((r) => r.weight === 0 && !r.done),
    ).toBe(true);
    expect(() => addSessionExercise(added, "leg-press")).toThrow();
    let removed = removeSessionExercise(moved, "leg-press");
    for (const id of ["calf", "rdl", "curl"])
      removed = removeSessionExercise(removed, id);
    expect(() => removeSessionExercise(removed, "extension")).toThrow();
    expect(s.plan).toEqual(defaultTemplate().entries);
  });
  it("kończy niepełny trening bez oznaczania pominiętych serii jako wykonane; kopia daje się odtworzyć", () => {
    const s = create();
    expect(() => finishSession(s)).toThrow(/co najmniej/);
    const changed = updatePairedSet(s, visibleSets(s)[0], {
      done: true,
      weight: 10,
    });
    const ended = finishSession(changed, "2026-10-01T11:00:00Z");
    expect(ended.sets.filter((r) => r.done)).toHaveLength(2);
    expect(visibleSets(ended)).toHaveLength(12);
    expect(
      backupSchema.safeParse({
        version: 4,
        exportedAt: ended.ended,
        profile: defaultProfile(),
        templates: [defaultTemplate()],
        sessions: [ended],
        logs: [],
      }).success,
    ).toBe(true);
    expect(() =>
      finishSession(
        updatePairedSet(changed, visibleSets(changed)[0], { reps: 0 }),
      ),
    ).toThrow();
    const future = create();
    future.started = "2026-10-02T10:00:00Z";
    expect(previousExercise([ended], future, "calf")?.id).toBe(ended.id);
    expect(previousExercise([ended], future, "rdl")).toBeUndefined();
    const doses = withPreviousDoses(defaultTemplate(), [ended]);
    expect(doses.entries[0].weight).toBe(10);
    expect(doses.entries[1]).toEqual(defaultTemplate().entries[1]);
  });
});

it("nie przenosi dawki ćwiczenia, gdy stary zapis ma wykonaną tylko jedną stronę", () => {
  const s = create();
  const asymmetric = {
    ...s,
    sets: s.sets.map((row) => ({
      ...row,
      weight: 15,
      done:
        (row.exerciseId === "calf" && row.side === "P") ||
        row.exerciseId === "rdl",
    })),
  };
  const ended = finishSession(asymmetric, "2026-10-01T11:00:00Z");
  const doses = withPreviousDoses(defaultTemplate(), [ended]);
  expect(doses.entries[0].weight).toBe(0);
  expect(doses.entries[1].weight).toBe(15);
  const next = create();
  next.started = "2026-10-02T10:00:00Z";
  expect(previousExercise([ended], next, "calf")).toBeUndefined();
  expect(previousExercise([ended], next, "rdl")?.id).toBe(ended.id);
});

it("copies doses forward to unfinished pairs without changing prior or completed sides", async () => {
  const { copySetForward } = await import("./training");
  let original = create();
  original = updatePairedSet(original, visibleSets(original)[0], {
    weight: 12.5,
    reps: 9,
  });
  original.sets.find(
    (s) => s.exerciseId === "calf" && s.index === 1 && s.side === "P",
  )!.done = true;
  const copied = copySetForward(original, "calf", 0);
  expect(
    copied.sets.filter((s) => s.exerciseId === "calf" && s.index === 1),
  ).toEqual(
    original.sets.filter((s) => s.exerciseId === "calf" && s.index === 1),
  );
  expect(
    copied.sets.filter((s) => s.exerciseId === "calf" && s.index === 2),
  ).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        side: "L",
        weight: 12.5,
        reps: 9,
        done: false,
      }),
      expect.objectContaining({
        side: "P",
        weight: 12.5,
        reps: 9,
        done: false,
      }),
    ]),
  );
  expect(copied.sets.filter((s) => s.exerciseId !== "calf")).toEqual(
    original.sets.filter((s) => s.exerciseId !== "calf"),
  );
  expect(copySetForward(copied, "calf", 2)).toEqual(copied);
});
