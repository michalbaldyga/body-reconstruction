import { timerPresetSchema, type TimerPreset } from "./timerPresets";
import Dexie, { type Table } from "dexie";
import {
  setCustomExercises,
  customExerciseSchema,
  exerciseCatalog,
  type CustomExercise,
} from "./catalog";
import {
  type PainLog,
  type Session,
  type WorkoutTemplate,
  defaultTemplate,
  upperTemplate,
  defaultProfile,
  type Profile,
  backupSchema,
  profileSchema,
} from "./domain";
class RehabDB extends Dexie {
  logs!: Table<PainLog, string>;
  sessions!: Table<Session, string>;
  templates!: Table<WorkoutTemplate, string>;
  settings!: Table<Profile, string>;
  customExercises!: Table<CustomExercise, string>;
  timerPresets!: Table<TimerPreset, string>;
  constructor() {
    super("body-reconstruction-v1");
    this.version(1).stores({ logs: "id,&date", sessions: "id,started" });
    this.version(2)
      .stores({
        logs: "id,&date",
        sessions: "id,started",
        templates: "id,name",
      })
      .upgrade((tx) => tx.table("templates").add(defaultTemplate()));
    this.version(3)
      .stores({
        logs: "id,&date",
        sessions: "id,started",
        templates: "id,name",
        settings: "id",
      })
      .upgrade(async (tx) => {
        await tx.table("settings").put(defaultProfile());
        await tx.table("templates").put(upperTemplate());
      });
    this.version(4).stores({ customExercises: "id,name" });
    this.version(5).stores({ timerPresets: "id,name" });
    this.on("populate", (tx) => {
      tx.table("settings").add(defaultProfile());
      tx.table("templates").add(upperTemplate());
      tx.table("templates").add(defaultTemplate());
    });
  }
}
export const db = new RehabDB();
export async function exportBackup() {
  return db.transaction(
    "r",
    [
      db.logs,
      db.sessions,
      db.templates,
      db.settings,
      db.customExercises,
      db.timerPresets,
    ],
    async () => ({
      version: 6 as const,
      timerPresets: await db.timerPresets.toArray(),
      customExercises: await db.customExercises.toArray(),
      profile: profileSchema.parse(
        (await db.settings.get("profile")) ?? defaultProfile(),
      ),
      templates: await db.templates.toArray(),
      exportedAt: new Date().toISOString(),
      logs: await db.logs.toArray(),
      sessions: await db.sessions.toArray(),
    }),
  );
}
export async function importBackup(raw: unknown) {
  const data = backupSchema.parse(raw);
  await db.transaction(
    "rw",
    [
      db.logs,
      db.sessions,
      db.templates,
      db.settings,
      db.customExercises,
      db.timerPresets,
    ],
    async () => {
      await db.timerPresets.clear();
      await db.timerPresets.bulkAdd(data.timerPresets ?? []);
      await db.customExercises.clear();
      await db.customExercises.bulkAdd(data.customExercises ?? []);
      await db.settings.put(data.profile ?? defaultProfile());
      await db.templates.clear();
      await db.templates.bulkAdd(
        data.version === 1 ? [defaultTemplate()] : data.templates!,
      );
      await db.logs.clear();
      await db.sessions.clear();
      await db.logs.bulkAdd(data.logs);
      await db.sessions.bulkAdd(data.sessions);
    },
  );
  await refreshExerciseLibrary();
}

export async function refreshExerciseLibrary() {
  setCustomExercises(await db.customExercises.toArray());
}
export async function createCustomExercise(raw: {
  name: string;
  equipment: string;
  detail: string;
  unilateral: boolean;
  weightMode: "total" | "additional";
}) {
  const entry = customExerciseSchema.parse({
    ...raw,
    id: "custom-" + crypto.randomUUID(),
    sites: [],
    weight: 0,
    reps: 8,
    step: 0,
  });
  await db.transaction("rw", db.customExercises, async () => {
    const stored = await db.customExercises.toArray();
    const normalize = (value: string) =>
      value.trim().replace(/\s+/g, " ").toLocaleLowerCase("pl");
    if (
      [...exerciseCatalog, ...stored].some(
        (e) => normalize(e.name) === normalize(entry.name),
      )
    )
      throw Error("Ćwiczenie o takiej nazwie już istnieje.");
    if (stored.length >= 500)
      throw Error("Osiągnięto limit 500 własnych ćwiczeń.");
    await db.customExercises.add(entry);
  });
  await refreshExerciseLibrary();
  return entry;
}

export async function updateCustomExercise(raw: CustomExercise) {
  const entry = customExerciseSchema.parse(raw);
  await db.transaction("rw", db.customExercises, async () => {
    if (!(await db.customExercises.get(entry.id)))
      throw Error("Nie znaleziono ćwiczenia.");
    const normalize = (s: string) =>
      s.trim().replace(/\s+/g, " ").toLocaleLowerCase("pl");
    const stored = await db.customExercises.toArray();
    if (
      [...exerciseCatalog, ...stored].some(
        (e) => e.id !== entry.id && normalize(e.name) === normalize(entry.name),
      )
    )
      throw Error("Ćwiczenie o takiej nazwie już istnieje.");
    await db.customExercises.put(entry);
  });
  await refreshExerciseLibrary();
}
export async function saveTimerPreset(raw: TimerPreset) {
  const entry = timerPresetSchema.parse(raw);
  await db.transaction("rw", db.timerPresets, async () => {
    const stored = await db.timerPresets.toArray();
    if (
      stored.some(
        (p) =>
          p.id !== entry.id &&
          p.name.toLocaleLowerCase("pl") === entry.name.toLocaleLowerCase("pl"),
      )
    )
      throw Error("Konfiguracja o tej nazwie już istnieje.");
    if (stored.length >= 100 && !stored.some((p) => p.id === entry.id))
      throw Error("Limit 100 konfiguracji HSR.");
    await db.timerPresets.put(entry);
  });
  return entry;
}
