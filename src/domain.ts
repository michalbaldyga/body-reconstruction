import { timerPresetSchema } from "./timerPresets";
import { z } from "zod";
// Indeksy pierwszych trzech okolic są stałe dla zgodności ze starymi wpisami.
export const sites = [
  "Achilles",
  "PHT",
  "Czworogłowy",
  "Szyja — mostkowo-obojczykowo-sutkowy (MOS)",
  "Piersiowy",
  "Czworoboczny",
  "Bark / stożek rotatorów",
  "Biceps",
  "Triceps",
  "Łokieć — strona boczna",
  "Łokieć — strona przyśrodkowa",
  "Nadgarstek / przedramię",
];
export const defaultMonitoredSites = [0, 1, 2, 3, 4, 5];
export type BodyGroup = "lower" | "upper";
export const MAX_AREAS = 112;
const siteIdSchema = z.number().int().min(0).max(1_000_000);
export const monitoredSitesSchema = z
  .array(siteIdSchema)
  .min(1)
  .max(MAX_AREAS)
  .refine((ids) => new Set(ids).size === ids.length, "Powtórzone okolice");
export const customSiteSchema = z.object({
  id: siteIdSchema.refine(
    (id) => id >= sites.length,
    "Identyfikator zajęty przez obszar wbudowany",
  ),
  name: z.string().trim().min(1, "Wpisz nazwę obszaru").max(80),
  group: z.enum(["lower", "upper"]),
  archived: z.boolean().optional(),
});
export const profileSchema = z
  .object({
    id: z.literal("profile"),
    monitoredSites: monitoredSitesSchema,
    customSites: z.array(customSiteSchema).max(100).default([]),
    areaOverrides: z
      .array(
        z.object({
          id: z
            .number()
            .int()
            .min(0)
            .max(sites.length - 1),
          name: z.string().trim().min(1).max(80),
          group: z.enum(["lower", "upper"]),
          archived: z.boolean().optional(),
        }),
      )
      .max(sites.length)
      .optional(),
  })
  .superRefine((profile, ctx) => {
    const known = new Set([
      ...sites.map((_, id) => id),
      ...profile.customSites.map((s) => s.id),
    ]);
    const allAreas = profileAreas(profile, true);
    const names = allAreas.map((s) => normalizeAreaName(s.name));
    if (
      new Set((profile.areaOverrides ?? []).map((s) => s.id)).size !==
        (profile.areaOverrides ?? []).length ||
      new Set(names).size !== names.length ||
      new Set(profile.customSites.map((s) => s.id)).size !==
        profile.customSites.length
    )
      ctx.addIssue({
        code: "custom",
        message: "Taki obszar już istnieje",
      });
    if (
      profile.monitoredSites.some(
        (id) => !known.has(id) || allAreas.find((a) => a.id === id)?.archived,
      )
    )
      ctx.addIssue({ code: "custom", message: "Nieznany monitorowany obszar" });
  });
function normalizeAreaName(name: string) {
  return name.trim().replace(/\s+/g, " ").toLocaleLowerCase("pl");
}
export type Profile = z.infer<typeof profileSchema>;
export const defaultProfile = (): Profile => ({
  id: "profile",
  monitoredSites: [...defaultMonitoredSites],
  customSites: [],
});
export function profileAreas(profile: Profile, includeArchived = false) {
  return [
    ...sites.map((name, id) => ({
      id,
      name,
      group: (id < 3 ? "lower" : "upper") as BodyGroup,
      archived: false,
      ...profile.areaOverrides?.find((area) => area.id === id),
    })),
    ...profile.customSites,
  ].filter((area) => includeArchived || !area.archived);
}
export function areaName(profile: Profile, id: number) {
  return (
    profileAreas(profile, true).find((s) => s.id === id)?.name ??
    "Nieznany obszar"
  );
}
export function addCustomSite(
  profile: Profile,
  name: string,
  group: BodyGroup,
): Profile {
  const id =
    Math.max(sites.length - 1, ...profile.customSites.map((s) => s.id)) + 1;
  const result = profileSchema.safeParse({
    ...profile,
    customSites: [...profile.customSites, { id, name, group }],
    monitoredSites: [...profile.monitoredSites, id],
  });
  if (!result.success) throw Error(result.error.issues[0].message);
  return result.data;
}
import {
  exercises,
  exerciseCatalog,
  exerciseById,
  builtInExercises,
  customExerciseSchema,
  type Exercise,
} from "./catalog";
export {
  exercises,
  exerciseCatalog,
  exerciseById,
  customExerciseSchema,
  type CustomExercise,
  type Exercise,
} from "./catalog";
export const doseSchema = z.object({
  weight: z.number().min(0).max(500),
  reps: z.number().int().min(0).max(50),
});
export type Dose = z.infer<typeof doseSchema>;
export const exerciseIdSchema = z
  .string()
  .refine(
    (id) =>
      builtInExercises.some((e) => e.id === id) ||
      customExerciseSchema.shape.id.safeParse(id).success,
    "Nieznane ćwiczenie",
  );
export const planEntrySchema = z.object({
  exerciseId: exerciseIdSchema,
  sets: z.number().int().min(1).max(10),
  weight: z.number().min(0).max(500),
  reps: z.number().int().min(0).max(50),
  note: z.string().max(1000),
});
export const planEntriesSchema = z
  .array(planEntrySchema)
  .min(1)
  .max(30)
  .refine(
    (entries) =>
      new Set(entries.map((e) => e.exerciseId)).size === entries.length,
    "Ćwiczenie może wystąpić w planie tylko raz",
  );
export const templateSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(80),
  entries: planEntriesSchema,
});
export type PlanEntry = z.infer<typeof planEntrySchema>;
export type WorkoutTemplate = z.infer<typeof templateSchema>;
export function defaultTemplate(): WorkoutTemplate {
  return {
    id: "original-plan",
    name: "Plan początkowy",
    entries: exercises.map((e) => ({
      exerciseId: e.id,
      sets: 3,
      weight: e.weight,
      reps: e.reps,
      note: "",
    })),
  };
}
const painSchema = z.number().int().min(0).max(10);
export const logSchema = z
  .object({
    id: z.string(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    at: z.string().datetime(),
    values: z.array(painSchema).min(1).max(MAX_AREAS),
    siteIds: monitoredSitesSchema.optional(),
    context: z.string().max(100),
    note: z.string().max(2000),
  })
  .superRefine((log, ctx) => {
    if (
      log.siteIds
        ? log.siteIds.length !== log.values.length
        : log.values.length !== 3
    )
      ctx.addIssue({
        code: "custom",
        message: "Oceny muszą odpowiadać zapisanym okolicom",
      });
  });
export function logSiteIds(log: PainLog): number[] {
  return log.siteIds ?? [0, 1, 2];
}
export function painValue(
  log: PainLog | undefined,
  site: number,
): number | undefined {
  return log ? log.values[logSiteIds(log).indexOf(site)] : undefined;
}
export type PainLog = z.infer<typeof logSchema>;
export const setSchema = z.object({
  exerciseId: exerciseIdSchema,
  side: z.enum(["L", "P", "both"]),
  index: z.number().int().min(0).max(9),
  weight: z.number().min(0).max(500),
  reps: z.number().int().min(0).max(50),
  done: z.boolean(),
});
export type SetLog = z.infer<typeof setSchema>;
export const sessionSchema = z
  .object({
    id: z.string(),
    started: z.string().datetime(),
    ended: z.string().datetime().optional(),
    sets: z.array(setSchema).min(1).max(600),
    plan: planEntriesSchema.optional(),
    planName: z.string().max(80).optional(),
    exerciseSnapshots: z.array(customExerciseSchema).max(30).optional(),
    templateId: z.string().optional(),
    note: z.string().max(2000),
    prescribed: z
      .array(z.object({ exerciseId: z.string(), dose: doseSchema }))
      .optional(),
    decision: z.string().max(20000).optional(),
    ruleVersion: z.string().optional(),
    editedAt: z.string().datetime().optional(),
  })
  .superRefine((s, ctx) => {
    const entries = s.plan ?? defaultTemplate().entries;
    const snapshots = s.exerciseSnapshots ?? [];
    if (new Set(snapshots.map((e) => e.id)).size !== snapshots.length)
      ctx.addIssue({ code: "custom", message: "Powtórzone definicje ćwiczeń" });
    const expected = entries.flatMap((entry) => {
      const e =
        snapshots.find((e) => e.id === entry.exerciseId) ??
        builtInExercises.find((e) => e.id === entry.exerciseId);
      if (!e) {
        ctx.addIssue({
          code: "custom",
          message: "Brak definicji ćwiczenia w treningu",
        });
        return [];
      }
      return (e.unilateral ? ["L", "P"] : ["both"]).flatMap((side) =>
        Array.from(
          { length: entry.sets },
          (_, index) => `${e.id}/${side}/${index}`,
        ),
      );
    });
    const keys = s.sets.map((x) => `${x.exerciseId}/${x.side}/${x.index}`);
    if (
      keys.length !== expected.length ||
      new Set(keys).size !== keys.length ||
      keys.some((key) => !expected.includes(key))
    )
      ctx.addIssue({ code: "custom", message: "Nieprawidłowy zestaw serii" });
    if (s.ended && s.sets.some((x) => x.done && x.reps < 1))
      ctx.addIssue({
        code: "custom",
        message: "Wykonana seria wymaga powtórzeń",
      });
    if (s.ended && s.ended < s.started)
      ctx.addIssue({
        code: "custom",
        message: "Koniec treningu jest wcześniejszy niż początek",
      });
  });
export type Session = z.infer<typeof sessionSchema>;
// Zachowujemy zapis L/P dla zgodności ze starszymi kopiami. Formularz edytuje parę naraz.
export function visibleSets(session: Session) {
  return session.sets.filter((s) => s.side !== "P");
}
export function updatePairedSet(
  session: Session,
  row: SetLog,
  patch: Partial<SetLog>,
): Session {
  return {
    ...session,
    sets: session.sets.map((s) =>
      s.exerciseId === row.exerciseId && s.index === row.index
        ? { ...s, ...patch }
        : s,
    ),
  };
}
export function completedSets(session: Session) {
  return visibleSets(session).filter((row) =>
    session.sets
      .filter((s) => s.exerciseId === row.exerciseId && s.index === row.index)
      .every((s) => s.done),
  );
}
export function completedGroups(session: Session) {
  return completedSets(session).length;
}
export function validateHistoricalSession(
  raw: unknown,
  sessions: Session[],
  now = new Date(),
): Session {
  const s = sessionSchema.parse(raw);
  if (
    !s.ended ||
    new Date(s.ended).getTime() > now.getTime() ||
    new Date(s.started).getTime() > now.getTime()
  )
    throw Error(
      "Wpisz rzeczywisty początek i koniec treningu, bez dat z przyszłości.",
    );
  if (s.started >= s.ended)
    throw Error("Koniec treningu musi być późniejszy niż początek.");
  if (
    sessions.some(
      (other) =>
        other.id !== s.id &&
        new Date(s.started).getTime() <
          new Date(other.ended || now).getTime() &&
        new Date(s.ended!).getTime() > new Date(other.started).getTime(),
    )
  )
    throw Error(
      "Godziny pokrywają się z innym treningiem. Popraw datę lub godzinę.",
    );
  return s;
}
export const backupSchema = z
  .object({
    version: z.union([
      z.literal(1),
      z.literal(2),
      z.literal(3),
      z.literal(4),
      z.literal(5),
      z.literal(6),
    ]),
    timerPresets: z.array(timerPresetSchema).max(100).optional(),
    customExercises: z.array(customExerciseSchema).max(500).optional(),
    templates: z.array(templateSchema).max(200).optional(),
    profile: profileSchema.optional(),
    exportedAt: z.string().datetime(),
    logs: z.array(logSchema).max(30000),
    sessions: z.array(sessionSchema).max(10000),
  })
  .superRefine((data, ctx) => {
    if (data.version >= 5 && !data.customExercises)
      ctx.addIssue({
        code: "custom",
        message: "Brak biblioteki własnych ćwiczeń",
      });
    const library = data.customExercises ?? [];
    const presets = data.timerPresets ?? [];
    if (
      (data.version >= 6 && !data.timerPresets) ||
      (data.version < 6 &&
        (presets.length || library.some((e) => e.archived))) ||
      new Set(presets.map((p) => p.id)).size !== presets.length ||
      new Set(presets.map((p) => p.name.toLocaleLowerCase("pl"))).size !==
        presets.length
    )
      ctx.addIssue({
        code: "custom",
        message: "Niepoprawne konfiguracje HSR lub wersja kopii",
      });

    const knownExercises = new Set(
      [...builtInExercises, ...library].map((e) => e.id),
    );
    if (
      new Set(library.map((e) => e.id)).size !== library.length ||
      data.templates?.some((t) =>
        t.entries.some((e) => !knownExercises.has(e.exerciseId)),
      ) ||
      data.sessions.some((s) =>
        s.sets.some((e) => !knownExercises.has(e.exerciseId)),
      )
    )
      ctx.addIssue({
        code: "custom",
        message: "Brak definicji ćwiczenia lub powtórzone identyfikatory",
      });
    if (
      data.version < 5 &&
      (library.length ||
        data.profile?.areaOverrides?.length ||
        data.profile?.customSites.some((a) => a.archived) ||
        data.sessions.some((s) => s.exerciseSnapshots?.length))
    )
      ctx.addIssue({
        code: "custom",
        message: "Nowe ustawienia i ćwiczenia wymagają kopii v5",
      });
    if (data.version >= 2 && !data.templates)
      ctx.addIssue({ code: "custom", message: "Brak planów w kopii" });
    if (data.version >= 3 && !data.profile)
      ctx.addIssue({ code: "custom", message: "Brak profilu w kopii" });
    const knownAreas = new Set(
      profileAreas(data.profile ?? defaultProfile(), true).map((s) => s.id),
    );
    if (
      data.logs.some((log) => logSiteIds(log).some((id) => !knownAreas.has(id)))
    )
      ctx.addIssue({
        code: "custom",
        message: "Brak definicji obszaru z pomiaru",
      });
    if (
      data.version < 4 &&
      (data.profile?.customSites.length ||
        data.logs.some((log) =>
          logSiteIds(log).some((id) => id >= sites.length),
        ))
    )
      ctx.addIssue({
        code: "custom",
        message: "Własne obszary wymagają kopii v4",
      });
    if (
      data.templates &&
      new Set(data.templates.map((t) => t.id)).size !== data.templates.length
    )
      ctx.addIssue({ code: "custom", message: "Powtórzone plany" });
    for (const records of [data.logs, data.sessions])
      if (new Set(records.map((x) => x.id)).size !== records.length)
        ctx.addIssue({ code: "custom", message: "Powtórzone identyfikatory" });
    if (new Set(data.logs.map((x) => x.date)).size !== data.logs.length)
      ctx.addIssue({ code: "custom", message: "Powtórzone dni" });
    if (data.sessions.filter((x) => !x.ended).length > 1)
      ctx.addIssue({
        code: "custom",
        message: "Więcej niż jeden aktywny trening",
      });
  });
export function day(at: string | Date) {
  const d = new Date(at);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
// Calendar days follow the same local date convention as the morning diary.
export function painMonitor(session: Session, logs: PainLog[]) {
  return [0, 1, 2].map((offset) => {
    const date = new Date(session.started);
    date.setDate(date.getDate() + offset);
    const dateKey = day(date);
    const log = logs.find(
      (entry) =>
        entry.date === dateKey &&
        (offset !== 0 ||
          new Date(entry.at).getTime() <= new Date(session.started).getTime()),
    );
    return { date: dateKey, log };
  });
}
export function newSession(
  doses: Record<string, Dose>,
  at = new Date().toISOString(),
  template?: WorkoutTemplate,
): Session {
  const plan = template
    ? planEntriesSchema.parse(template.entries)
    : defaultTemplate().entries.map((e) => ({ ...e, ...doses[e.exerciseId] }));
  return {
    id: crypto.randomUUID(),
    started: at,
    note: "",
    ruleVersion: "0.2-manual",
    ...(plan.some((e) => e.exerciseId.startsWith("custom-"))
      ? {
          exerciseSnapshots: plan
            .filter((e) => e.exerciseId.startsWith("custom-"))
            .map((e) => customExerciseSchema.parse(exerciseById(e.exerciseId))),
        }
      : {}),
    ...(template
      ? {
          plan: structuredClone(plan),
          planName: template.name,
          templateId: template.id,
        }
      : {}),
    prescribed: plan.map((e) => ({
      exerciseId: e.exerciseId,
      dose: { weight: e.weight, reps: e.reps },
    })),
    sets: plan.flatMap((entry) =>
      (exerciseById(entry.exerciseId).unilateral
        ? (["L", "P"] as const)
        : (["both"] as const)
      ).flatMap((side) =>
        Array.from({ length: entry.sets }, (_, index) => ({
          exerciseId: entry.exerciseId,
          side,
          index,
          weight: entry.weight,
          reps: entry.reps,
          done: false,
        })),
      ),
    ),
  };
}
export function sessionExercises(session: Session) {
  return (
    session.plan?.map((e) => e.exerciseId) ?? [
      ...new Set(session.sets.map((s) => s.exerciseId)),
    ]
  ).map(
    (id) =>
      session.exerciseSnapshots?.find((e) => e.id === id) ?? exerciseById(id),
  );
}
export function sessionPlan(session: Session): PlanEntry[] {
  return (
    session.plan ??
    sessionExercises(session).map((e) => {
      const rows = visibleSets(session).filter((s) => s.exerciseId === e.id);
      return {
        exerciseId: e.id,
        sets: rows.length,
        weight: rows[0].weight,
        reps: rows[0].reps,
        note: "",
      };
    })
  );
}
export function replaceSessionExercise(
  session: Session,
  from: string,
  to: string,
): Session {
  if (session.sets.some((s) => s.exerciseId === to))
    throw Error("To ćwiczenie jest już w treningu.");
  const plan = sessionPlan(session).map((e) =>
    e.exerciseId === from
      ? { ...e, exerciseId: to, weight: 0, reps: 0, note: "" }
      : e,
  );
  const replacement = newSession({}, session.started, {
    id: session.templateId ?? "custom",
    name: session.planName ?? "Trening",
    entries: plan,
  });
  return {
    ...session,
    plan,
    prescribed: replacement.prescribed,
    exerciseSnapshots: [
      ...(session.exerciseSnapshots ?? []).filter((e) => e.id !== from),
      ...(replacement.exerciseSnapshots ?? []).filter((e) => e.id === to),
    ],
    sets: plan.flatMap((entry) =>
      entry.exerciseId === to
        ? replacement.sets.filter((s) => s.exerciseId === to)
        : session.sets.filter((s) => s.exerciseId === entry.exerciseId),
    ),
  };
}

// Neutralne obciążenia: własne kilogramy użytkownik wpisuje lokalnie.
export function upperTemplate(): WorkoutTemplate {
  return {
    id: "upper-plan",
    name: "Góra — plan startowy",
    entries: [
      ["hammer-chest-press", 10],
      ["incline-bench-row", 10],
      ["biceps-curl", 10],
      ["triceps-pushdown-single", 12],
      ["external-rotation", 10],
      ["y-raises", 8],
      ["wall-slides", 8],
    ].map(([exerciseId, reps]) => ({
      exerciseId: String(exerciseId),
      sets: 2,
      weight: 0,
      reps: Number(reps),
      note: "",
    })),
  };
}

// Use the latest completed occurrence of each exercise, even across templates.
export function withPreviousDoses(
  template: WorkoutTemplate,
  sessions: Session[],
): WorkoutTemplate {
  const completed = sessions
    .filter((s) => s.ended)
    .sort((a, b) => b.started.localeCompare(a.started));
  return {
    ...structuredClone(template),
    entries: template.entries.map((entry) => {
      const previous = completed.find((s) =>
        completedSets(s).some((row) => row.exerciseId === entry.exerciseId),
      );
      if (!previous) return { ...entry };
      const rows = visibleSets(previous).filter(
        (row) => row.exerciseId === entry.exerciseId,
      );
      const dose = completedSets(previous).find(
        (row) => row.exerciseId === entry.exerciseId,
      )!;
      return {
        ...entry,
        sets: rows.length,
        weight: dose.weight,
        reps: dose.reps,
      };
    }),
  };
}

export function editArea(
  profile: Profile,
  id: number,
  patch: { name: string; group: BodyGroup; archived?: boolean },
): Profile {
  const current = profileAreas(profile, true).find((a) => a.id === id);
  if (!current) throw Error("Nieznany obszar");
  const result = profileSchema.safeParse({
    ...profile,
    ...(id < sites.length
      ? {
          areaOverrides: [
            ...(profile.areaOverrides ?? []).filter((a) => a.id !== id),
            { ...current, ...patch },
          ],
        }
      : {
          customSites: profile.customSites.map((a) =>
            a.id === id ? { ...a, ...patch } : a,
          ),
        }),
    monitoredSites: patch.archived
      ? profile.monitoredSites.filter((value) => value !== id)
      : profile.monitoredSites,
  });
  if (!result.success) throw Error(result.error.issues[0].message);
  return result.data;
}
