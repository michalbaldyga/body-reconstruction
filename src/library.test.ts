import "fake-indexeddb/auto";
import { beforeEach, describe, it, expect } from "vitest";
import { db, createCustomExercise, exportBackup, importBackup } from "./db";
import { setCustomExercises, exerciseById } from "./catalog";
import {
  backupSchema,
  defaultProfile,
  defaultTemplate,
  newSession,
  sessionSchema,
  sessionExercises,
  addCustomSite,
  editArea,
  profileAreas,
  areaName,
} from "./domain";
import { addSessionExercise } from "./training";
import { replaceSessionExercise } from "./domain";
beforeEach(async () => {
  await Promise.all([
    db.logs.clear(),
    db.sessions.clear(),
    db.templates.clear(),
    db.customExercises.clear(),
  ]);
  await db.settings.put(defaultProfile());
  setCustomExercises([]);
});
describe("biblioteka i kopia v5", () => {
  it("zapisuje własne ćwiczenie, kopię definicji w sesji i przenosi do czystej bazy", async () => {
    const e = await createCustomExercise({
      name: "Moja maszyna",
      equipment: "Maszyna",
      detail: "Ustawienie 4",
      unilateral: true,
      weightMode: "additional",
    });
    const template = {
      id: "own",
      name: "Mój plan",
      entries: [{ exerciseId: e.id, sets: 2, weight: 12.5, reps: 8, note: "" }],
    };
    await db.templates.put(template);
    const s = newSession({}, undefined, template);
    await db.sessions.put(sessionSchema.parse(s));
    expect(s.sets).toHaveLength(4);
    expect(s.exerciseSnapshots?.[0].name).toBe("Moja maszyna");
    const added = addSessionExercise(
      newSession({}, undefined, defaultTemplate()),
      e.id,
    );
    expect(sessionSchema.safeParse(added).success).toBe(true);
    const replaced = replaceSessionExercise(
      newSession({}, undefined, defaultTemplate()),
      "calf",
      e.id,
    );
    expect(sessionSchema.safeParse(replaced).success).toBe(true);
    const before = await exportBackup();
    expect(before.version).toBe(6);
    expect(backupSchema.safeParse(before).success).toBe(true);
    setCustomExercises([]);
    expect(sessionSchema.safeParse(s).success).toBe(true);
    expect(sessionExercises(s)[0].name).toBe("Moja maszyna");
    await db.customExercises.clear();
    await importBackup(before);
    expect(exerciseById(e.id).weightMode).toBe("additional");
    expect((await exportBackup()).sessions).toEqual(before.sessions);
    await expect(
      createCustomExercise({
        name: " moja maszyna ",
        equipment: "Inny",
        detail: "",
        unilateral: false,
        weightMode: "total",
      }),
    ).rejects.toThrow(/już istnieje/);
  });
  it("odrzuca brakujące definicje i błędne strony przed zastąpieniem bazy", async () => {
    const base = await exportBackup();
    const unknown = "custom-00000000-0000-0000-0000-000000000001";
    await db.logs.add({
      id: "keep",
      date: "2026-01-01",
      at: "2026-01-01T10:00:00Z",
      values: [1, 2, 3],
      context: "spacer",
      note: "",
    });
    await expect(
      importBackup({
        ...base,
        templates: [
          {
            id: "bad",
            name: "Błędny",
            entries: [
              { exerciseId: unknown, sets: 1, weight: 0, reps: 8, note: "" },
            ],
          },
        ],
      }),
    ).rejects.toThrow();
    expect(await db.logs.count()).toBe(1);
    const e = await createCustomExercise({
      name: "Test stron",
      equipment: "Guma",
      detail: "",
      unilateral: true,
      weightMode: "total",
    });
    const s = addSessionExercise(
      newSession({}, undefined, defaultTemplate()),
      e.id,
    );
    expect(
      sessionSchema.safeParse({
        ...s,
        sets: s.sets.filter(
          (row) => row.exerciseId !== e.id || row.side !== "P",
        ),
      }).success,
    ).toBe(false);
  });
  it("edytuje i archiwizuje obszary bez utraty identyfikatorów i historii", async () => {
    const initial = addCustomSite(defaultProfile(), "Przedramię", "upper"),
      id = initial.customSites[0].id;
    const renamed = editArea(initial, id, {
      name: "Lewe przedramię",
      group: "lower",
    });
    const archived = editArea(renamed, id, {
      name: "Lewe przedramię",
      group: "lower",
      archived: true,
    });
    expect(profileAreas(archived).some((a) => a.id === id)).toBe(false);
    expect(areaName(archived, id)).toBe("Lewe przedramię");
    expect(
      addCustomSite(archived, "Następny", "upper").customSites.at(-1)!.id,
    ).toBeGreaterThan(id);
    const hideBuiltin = editArea(archived, 1, {
      name: "PHT — okolica",
      group: "lower",
      archived: true,
    });
    await db.settings.put(hideBuiltin);
    await db.logs.add({
      id: "old",
      date: "2026-01-01",
      at: "2026-01-01T10:00:00Z",
      siteIds: [id, 1],
      values: [4, 2],
      context: "spacer",
      note: "",
    });
    const backup = await exportBackup();
    expect(backupSchema.safeParse(backup).success).toBe(true);
    await importBackup(backup);
    expect((await exportBackup()).logs).toEqual(backup.logs);
    expect(areaName((await exportBackup()).profile, 1)).toBe("PHT — okolica");
    const restored = editArea(hideBuiltin, id, {
      name: "Lewe przedramię",
      group: "upper",
      archived: false,
    });
    expect(profileAreas(restored).some((a) => a.id === id)).toBe(true);
  });
});

it("przyjmuje dotychczasową kopię v4 bez biblioteki i bez zmiany zapisanych treningów", async () => {
  const session = newSession({}, undefined, defaultTemplate());
  const old = {
    version: 4,
    exportedAt: new Date().toISOString(),
    profile: defaultProfile(),
    templates: [defaultTemplate()],
    sessions: [session],
    logs: [],
  };
  await importBackup(old);
  expect((await exportBackup()).sessions).toEqual([session]);
  expect((await exportBackup()).customExercises).toEqual([]);
});

it("odrzuca plan sesji z brakującą definicją, nawet jeśli pominięto jej wszystkie serie", () => {
  const session = newSession({}, undefined, defaultTemplate());
  expect(
    sessionSchema.safeParse({
      ...session,
      plan: [
        ...defaultTemplate().entries,
        {
          exerciseId: "custom-00000000-0000-0000-0000-000000000001",
          sets: 1,
          weight: 0,
          reps: 8,
          note: "",
        },
      ],
    }).success,
  ).toBe(false);
});

it("editing and archiving a custom exercise preserves historic definitions and backup", async () => {
  const { updateCustomExercise } = await import("./db");
  const exercise = await createCustomExercise({
    name: "Moje wiosło",
    equipment: "Guma",
    detail: "",
    unilateral: false,
    weightMode: "total",
  });
  const session = addSessionExercise(newSession({}), exercise.id);
  await db.sessions.put(session);
  await updateCustomExercise({
    ...exercise,
    name: "Wiosło po zmianie",
    unilateral: true,
    archived: true,
  });
  expect(exerciseById(exercise.id).archived).toBe(true);
  const stored = (await db.sessions.get(session.id))!;
  expect(sessionExercises(stored).find((e) => e.id === exercise.id)?.name).toBe(
    "Moje wiosło",
  );
  expect(sessionSchema.safeParse(stored).success).toBe(true);
  const backup = await exportBackup();
  await importBackup(backup);
  expect(exerciseById(exercise.id).archived).toBe(true);
  expect((await db.sessions.get(session.id))?.sets).toEqual(session.sets);
});
