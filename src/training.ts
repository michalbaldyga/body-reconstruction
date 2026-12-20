import {
  completedSets,
  newSession,
  sessionPlan,
  sessionSchema,
  visibleSets,
  exerciseById,
  type Session,
  type PlanEntry,
} from "./domain";

// Rebuild only the plan structure. Keep every existing side and set value intact.
function applyPlan(
  session: Session,
  plan: PlanEntry[],
  sets = session.sets,
): Session {
  return sessionSchema.parse({
    ...session,
    plan,
    ...(session.exerciseSnapshots
      ? {
          exerciseSnapshots: session.exerciseSnapshots.filter((e) =>
            plan.some((entry) => entry.exerciseId === e.id),
          ),
        }
      : {}),
    sets: plan.flatMap((e) =>
      sets.filter((s) => s.exerciseId === e.exerciseId),
    ),
  });
}

export function addSessionExercise(
  session: Session,
  exerciseId: string,
): Session {
  const plan = sessionPlan(session);
  if (plan.some((e) => e.exerciseId === exerciseId))
    throw Error("To ćwiczenie jest już w treningu.");
  const entry = {
    exerciseId,
    sets: 3,
    weight: 0,
    reps: exerciseById(exerciseId).reps,
    note: "",
  };
  const added = newSession({}, session.started, {
    id: "custom",
    name: "Trening",
    entries: [entry],
  });
  return applyPlan(
    {
      ...session,
      ...(added.exerciseSnapshots
        ? {
            exerciseSnapshots: [
              ...(session.exerciseSnapshots ?? []),
              ...added.exerciseSnapshots,
            ],
          }
        : {}),
    },
    [...plan, entry],
    [...session.sets, ...added.sets],
  );
}

export function removeSessionExercise(
  session: Session,
  exerciseId: string,
): Session {
  const plan = sessionPlan(session).filter((e) => e.exerciseId !== exerciseId);
  if (!plan.length)
    throw Error("Zostaw co najmniej jedno ćwiczenie lub odrzuć trening.");
  return applyPlan(session, plan);
}

export function moveSessionExercise(
  session: Session,
  exerciseId: string,
  delta: number,
): Session {
  const plan = [...sessionPlan(session)];
  const i = plan.findIndex((e) => e.exerciseId === exerciseId);
  if (i < 0 || i + delta < 0 || i + delta >= plan.length) return session;
  [plan[i], plan[i + delta]] = [plan[i + delta], plan[i]];
  return applyPlan(session, plan);
}

export function addSessionSet(session: Session, exerciseId: string): Session {
  const plan = sessionPlan(session);
  const entry = plan.find((e) => e.exerciseId === exerciseId)!;
  if (entry.sets >= 10) return session;
  const previous = session.sets.filter(
    (s) => s.exerciseId === exerciseId && s.index === entry.sets - 1,
  );
  return applyPlan(
    session,
    plan.map((e) => (e === entry ? { ...e, sets: e.sets + 1 } : e)),
    [
      ...session.sets,
      ...previous.map((s) => ({ ...s, index: entry.sets, done: false })),
    ],
  );
}

export function removeSessionSet(
  session: Session,
  exerciseId: string,
  index: number,
): Session {
  const plan = sessionPlan(session);
  const entry = plan.find((e) => e.exerciseId === exerciseId)!;
  if (entry.sets <= 1) return session;
  const sets = session.sets
    .filter((s) => s.exerciseId !== exerciseId || s.index !== index)
    .map((s) =>
      s.exerciseId === exerciseId && s.index > index
        ? { ...s, index: s.index - 1 }
        : s,
    );
  return applyPlan(
    session,
    plan.map((e) => (e === entry ? { ...e, sets: e.sets - 1 } : e)),
    sets,
  );
}

export function previousExercise(
  sessions: Session[],
  current: Session,
  exerciseId: string,
) {
  return sessions
    .filter(
      (s) =>
        s.id !== current.id &&
        s.ended &&
        s.started < current.started &&
        completedSets(s).some((row) => row.exerciseId === exerciseId),
    )
    .sort((a, b) => b.started.localeCompare(a.started))[0];
}

export function finishSession(
  session: Session,
  ended = new Date().toISOString(),
) {
  if (
    !visibleSets(session).some((row) =>
      session.sets
        .filter((s) => s.exerciseId === row.exerciseId && s.index === row.index)
        .every((s) => s.done),
    )
  )
    throw Error("Zaznacz co najmniej jedną wykonaną serię przed zakończeniem.");
  return sessionSchema.parse({ ...session, ended });
}

// A completed side protects the entire pair from being overwritten.
export function copySetForward(
  session: Session,
  exerciseId: string,
  index: number,
): Session {
  const source = visibleSets(session).find(
    (s) => s.exerciseId === exerciseId && s.index === index,
  );
  if (!source) return session;
  return sessionSchema.parse({
    ...session,
    sets: session.sets.map((row) =>
      row.exerciseId === exerciseId &&
      row.index > index &&
      !session.sets.some(
        (s) => s.exerciseId === exerciseId && s.index === row.index && s.done,
      )
        ? { ...row, weight: source.weight, reps: source.reps }
        : row,
    ),
  });
}
