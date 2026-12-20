import { useState } from "react";
import { ExercisePicker } from "./Plans";
import { SetNumberInput } from "./SetNumberInput";
import {
  completedSets,
  sessionExercises,
  sessionPlan,
  visibleSets,
  updatePairedSet,
  type Session,
  type SetLog,
} from "./domain";
import {
  copySetForward,
  addSessionSet,
  removeSessionSet,
  removeSessionExercise,
  moveSessionExercise,
  previousExercise,
} from "./training";

export function SessionFields({
  session,
  disabled = false,
  onChange,
  onReplace,
  compact = false,
  history = [],
  onPlans,
}: {
  session: Session;
  disabled?: boolean;
  onChange: (next: Session) => void;
  onReplace?: (from: string, to: string) => void;
  compact?: boolean;
  history?: Session[];
  onPlans?: () => void;
}) {
  const exercises = sessionExercises(session);
  const [expanded, setExpanded] = useState<string[]>(() =>
    compact
      ? [
          exercises.find((e) =>
            session.sets.some((s) => s.exerciseId === e.id && !s.done),
          )?.id ?? exercises[0].id,
        ]
      : exercises.map((e) => e.id),
  );
  const [sourceRows, setSourceRows] = useState<Record<string, number>>({});
  const allOpen = exercises.every((e) => expanded.includes(e.id));
  return (
    <div
      className="session-fields"
      onKeyDown={(event) => {
        if (
          event.key !== "Enter" ||
          event.nativeEvent.isComposing ||
          !(event.target instanceof HTMLInputElement) ||
          event.target.getAttribute("role") !== "spinbutton"
        )
          return;
        event.preventDefault();
        const inputs = Array.from(
          event.currentTarget.querySelectorAll<HTMLInputElement>(
            'input[role="spinbutton"]',
          ),
        ).filter((input) => !input.disabled && input.getClientRects().length);
        inputs[inputs.indexOf(event.target) + 1]?.focus();
      }}
    >
      <div className="session-tools">
        {onPlans && (
          <button
            type="button"
            className="text-button"
            aria-label="Plany"
            onClick={onPlans}
          >
            Plany →
          </button>
        )}
        <button
          type="button"
          className="text-button"
          onClick={() => setExpanded(allOpen ? [] : exercises.map((e) => e.id))}
        >
          {allOpen ? "Zwiń wszystkie" : "Rozwiń wszystkie"}
        </button>
      </div>
      {exercises.map((e, exerciseIndex) => {
        const entry = sessionPlan(session).find(
          (entry) => entry.exerciseId === e.id,
        )!;
        const rows = visibleSets(session).filter((s) => s.exerciseId === e.id);
        const done = rows.filter((row) =>
          session.sets
            .filter((s) => s.exerciseId === e.id && s.index === row.index)
            .every((s) => s.done),
        ).length;
        const sourceIndex = Math.min(sourceRows[e.id] ?? 0, rows.length - 1);
        const canCopy = rows.some(
          (row) =>
            row.index > sourceIndex &&
            !session.sets.some(
              (s) => s.exerciseId === e.id && s.index === row.index && s.done,
            ),
        );
        const open = expanded.includes(e.id);
        const previous = previousExercise(history, session, e.id);
        const previousRows = previous
          ? completedSets(previous).filter((s) => s.exerciseId === e.id)
          : [];
        return (
          <section
            className={"exercise-card " + (open ? "is-open" : "")}
            key={e.id}
            aria-label={`Ćwiczenie: ${e.name}`}
          >
            <button
              type="button"
              className="exercise-toggle"
              aria-expanded={open}
              aria-controls={`exercise-${e.id}`}
              onClick={() =>
                setExpanded((ids) =>
                  open ? ids.filter((id) => id !== e.id) : [...ids, e.id],
                )
              }
            >
              <span
                className={
                  "exercise-index " +
                  (done === rows.length ? "is-complete" : "")
                }
              >
                {done === rows.length
                  ? "✓"
                  : String(exerciseIndex + 1).padStart(2, "0")}
              </span>
              <span className="exercise-heading">
                <h2>{e.name}</h2>
                <small>
                  {e.unilateral
                    ? "Na stronę · wspólny wpis L+P"
                    : e.weightMode === "additional"
                      ? "Ćwiczenie obustronne"
                      : "Ciężar całkowity"}
                  {e.weightMode === "additional" || e.id === "calf"
                    ? " · kg dodatkowe"
                    : ""}
                </small>
              </span>
              <span className="exercise-count">
                {done}/{rows.length}
                <span aria-hidden="true">{open ? "⌃" : "⌄"}</span>
              </span>
            </button>
            <div id={`exercise-${e.id}`} hidden={!open}>
              <div className="exercise-detail">{e.detail}</div>
              {rows.some((row) =>
                session.sets.some(
                  (s) =>
                    s.exerciseId === e.id &&
                    s.index === row.index &&
                    (s.reps !== row.reps ||
                      s.weight !== row.weight ||
                      s.done !== row.done),
                ),
              ) && (
                <p className="notice legacy-sides">
                  Stary zapis ma różne wartości dla stron:{" "}
                  {session.sets
                    .filter((s) => s.exerciseId === e.id)
                    .map(
                      (s) =>
                        `${s.side}, seria ${s.index + 1}: ${s.weight} kg × ${s.reps}`,
                    )
                    .join(" / ")}
                  . Zmiana pola zastosuje je do obu stron.
                </p>
              )}
              <table className="training-table">
                <thead>
                  <tr>
                    <th scope="col">Seria</th>
                    <th scope="col">Poprzednio</th>
                    <th scope="col">kg</th>
                    <th scope="col">Powt.</th>
                    <th scope="col">
                      <span aria-label="Wykonano">✓</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const pair = session.sets.filter(
                      (s) => s.exerciseId === e.id && s.index === row.index,
                    );
                    const isDone = pair.every((s) => s.done);
                    const prior = previousRows.find(
                      (s) => s.index === row.index && s.done,
                    );
                    const change = (patch: Partial<SetLog>) =>
                      onChange(updatePairedSet(session, row, patch));
                    return (
                      <tr
                        key={row.index}
                        className={isDone ? "set-complete" : ""}
                      >
                        <th scope="row">{row.index + 1}</th>
                        <td className="previous-set">
                          {prior ? (
                            <span
                              title={`${new Date(previous!.started).toLocaleDateString("pl-PL")}, ${previous!.sets
                                .filter(
                                  (s) =>
                                    s.exerciseId === e.id &&
                                    s.index === row.index,
                                )
                                .map(
                                  (s) =>
                                    `${s.side}: ${s.weight} kg × ${s.reps}`,
                                )
                                .join(" / ")}`}
                            >
                              {prior.weight} × {prior.reps}
                            </span>
                          ) : (
                            <span aria-label="Brak poprzedniego wyniku">—</span>
                          )}
                        </td>
                        <td>
                          <SetNumberInput
                            aria-label={`${e.name} seria ${row.index + 1} ciężar`}
                            type="number"
                            enterKeyHint="next"
                            onFocus={() =>
                              setSourceRows((old) => ({
                                ...old,
                                [e.id]: row.index,
                              }))
                            }
                            min="0"
                            max="500"
                            step="0.5"
                            value={row.weight}
                            disabled={disabled}
                            onValueChange={(weight) => change({ weight })}
                          />
                        </td>
                        <td>
                          <SetNumberInput
                            aria-label={`${e.name} seria ${row.index + 1} powtórzenia`}
                            type="number"
                            enterKeyHint="next"
                            onFocus={() =>
                              setSourceRows((old) => ({
                                ...old,
                                [e.id]: row.index,
                              }))
                            }
                            min="0"
                            max="50"
                            value={row.reps}
                            disabled={disabled}
                            onValueChange={(reps) => change({ reps })}
                          />
                        </td>
                        <td>
                          <label className="set-check">
                            <input
                              type="checkbox"
                              aria-label={`${e.name} seria ${row.index + 1} wykonana`}
                              checked={isDone}
                              disabled={disabled}
                              onChange={(ev) =>
                                change({ done: ev.target.checked })
                              }
                            />
                          </label>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {rows.length > 1 && (
                <div className="copy-series">
                  <button
                    type="button"
                    className="secondary"
                    disabled={disabled || !canCopy}
                    onClick={() =>
                      onChange(copySetForward(session, e.id, sourceIndex))
                    }
                  >
                    Zastosuj serię {sourceIndex + 1} do kolejnych
                  </button>
                  <small>
                    Ciężar i powtórzenia · tylko niewykonane serie. Wybierz
                    serię, dotykając jej pola.
                  </small>
                </div>
              )}
              <div className="exercise-bottom">
                <button
                  type="button"
                  className="text-button"
                  disabled={disabled || rows.length >= 10}
                  onClick={() => onChange(addSessionSet(session, e.id))}
                >
                  ＋ Dodaj serię
                </button>
                <details className="exercise-options">
                  <summary>Opcje</summary>
                  <div className="exercise-options-body">
                    <div className="actions">
                      <button
                        type="button"
                        className="secondary"
                        aria-label={`Przesuń w górę: ${e.name}`}
                        disabled={disabled || exerciseIndex === 0}
                        onClick={() =>
                          onChange(moveSessionExercise(session, e.id, -1))
                        }
                      >
                        ↑ W górę
                      </button>
                      <button
                        type="button"
                        className="secondary"
                        aria-label={`Przesuń w dół: ${e.name}`}
                        disabled={
                          disabled || exerciseIndex === exercises.length - 1
                        }
                        onClick={() =>
                          onChange(moveSessionExercise(session, e.id, 1))
                        }
                      >
                        ↓ W dół
                      </button>
                    </div>
                    {rows.map((row) => (
                      <button
                        key={row.index}
                        type="button"
                        className="text-button danger"
                        disabled={disabled || rows.length <= 1}
                        onClick={() => {
                          if (
                            session.sets.some(
                              (s) =>
                                s.exerciseId === e.id &&
                                s.index === row.index &&
                                s.done,
                            ) &&
                            !confirm("Usunąć wykonaną serię?")
                          )
                            return;
                          onChange(removeSessionSet(session, e.id, row.index));
                        }}
                      >
                        Usuń serię {row.index + 1}: {e.name}
                      </button>
                    ))}
                    {onReplace && (
                      <ExercisePicker
                        label={`Zamień: ${e.name}`}
                        excluded={exercises.map((e) => e.id)}
                        onPick={(id) => {
                          onReplace(e.id, id);
                          setExpanded((ids) => [...ids, id]);
                        }}
                      />
                    )}
                    <button
                      type="button"
                      className="text-button danger"
                      disabled={disabled || exercises.length <= 1}
                      onClick={() => {
                        if (
                          confirm(
                            `Usunąć ćwiczenie „${e.name}” i jego serie z tego treningu?`,
                          )
                        )
                          onChange(removeSessionExercise(session, e.id));
                      }}
                    >
                      Usuń: {e.name}
                    </button>
                  </div>
                </details>
              </div>
              <details
                className="exercise-note"
                open={entry.note ? true : undefined}
              >
                <summary>Notatka do ćwiczenia{entry.note ? " •" : ""}</summary>
                <label>
                  <span className="sr-only">
                    Notatka do ćwiczenia: {e.name}
                  </span>
                  <input
                    aria-label={`Notatka do ćwiczenia: ${e.name}`}
                    maxLength={1000}
                    value={entry.note}
                    disabled={disabled}
                    placeholder="Wskazówki, sprzęt, ustawienie maszyny"
                    onChange={(ev) =>
                      onChange({
                        ...session,
                        plan: sessionPlan(session).map((item) =>
                          item.exerciseId === e.id
                            ? { ...item, note: ev.target.value }
                            : item,
                        ),
                      })
                    }
                  />
                </label>
              </details>
              {previous && (
                <p className="previous-date">
                  Poprzednio:{" "}
                  {new Date(previous.started).toLocaleDateString("pl-PL")}. kg ×
                  powtórzenia.
                </p>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
