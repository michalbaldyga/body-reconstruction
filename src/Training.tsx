import { useState, type ReactNode } from "react";
import { ExercisePicker, PlanComposer } from "./Plans";
import { SessionFields } from "./SessionFields";
import {
  withPreviousDoses,
  completedGroups,
  exerciseById,
  sessionExercises,
  visibleSets,
  type Session,
  type WorkoutTemplate,
} from "./domain";
import { addSessionExercise } from "./training";

type Props = {
  session?: Session;
  summary: Session | null;
  templates: WorkoutTemplate[];
  workout: WorkoutTemplate;
  busy: boolean;
  saving: boolean;
  saveFailed: boolean;
  history: Session[];
  monitor: ReactNode;
  onWorkout: (workout: WorkoutTemplate) => void;
  onBegin: (workout: WorkoutTemplate) => void;
  onChange: (session: Session) => void;
  onReplace: (from: string, to: string) => void;
  onFinish: () => void;
  onDiscard: () => void;
  onEdit: (session: Session) => void;
  onDone: () => void;
  onDiary: () => void;
  onPlans: () => void;
  onRetry: () => void;
};
export function Training(p: Props) {
  const [blank, setBlank] = useState(false);
  const [custom, setCustom] = useState<WorkoutTemplate>({
    id: "custom",
    name: "Własny trening",
    entries: [],
  });
  const selected = blank ? custom : p.workout;
  const updateSelected = blank ? setCustom : p.onWorkout;
  const [monitorOpen, setMonitorOpen] = useState(false);
  if (p.summary) {
    const s = p.summary;
    return (
      <div className="training-view training-summary">
        <div className="summary-plan-link">
          <button
            type="button"
            className="text-button"
            aria-label="Plany"
            onClick={p.onPlans}
          >
            Plany →
          </button>
        </div>
        <div className="summary-success" aria-hidden="true">
          ✓
        </div>
        <h1>Trening zapisany.</h1>
        <p className="training-subtitle">
          {s.planName ?? "Plan początkowy"} ·{" "}
          {new Date(s.started).toLocaleDateString("pl-PL")}
        </p>
        <div className="summary-stats">
          <div>
            <strong>
              {completedGroups(s)}
              <small>/{visibleSets(s).length}</small>
            </strong>
            <span>wykonane serie</span>
          </div>
          <div>
            <strong>{sessionExercises(s).length}</strong>
            <span>ćwiczenia w sesji</span>
          </div>
        </div>
        <div className="training-section-title">
          <h2>Wykonane ćwiczenia</h2>
          <button className="text-button" onClick={() => p.onEdit(s)}>
            Edytuj
          </button>
        </div>
        <div className="summary-exercises">
          {sessionExercises(s).map((e) => {
            const rows = visibleSets(s).filter(
              (row) => row.exerciseId === e.id,
            );
            const done = rows.filter((row) =>
              s.sets
                .filter(
                  (item) =>
                    item.exerciseId === e.id && item.index === row.index,
                )
                .every((item) => item.done),
            );
            return (
              <div className="summary-exercise" key={e.id}>
                <div>
                  <strong>{e.name}</strong>
                  <p>
                    {done.length}/{rows.length} serii
                    {done.length
                      ? " · " +
                        done
                          .map((row) => `${row.weight} kg × ${row.reps}`)
                          .join(" / ")
                      : " · pominięto"}
                  </p>
                </div>
                <span className="summary-mark">
                  {done.length === rows.length ? "✓" : "—"}
                </span>
              </div>
            );
          })}
        </div>
        {s.note && <p className="summary-note">{s.note}</p>}
        <button className="summary-edit-note" onClick={() => p.onEdit(s)}>
          ＋ {s.note ? "Edytuj notatkę treningu" : "Dodaj notatkę do treningu"}
        </button>
        <div className="training-recovery">
          <strong>Sprawdź reakcję po treningu</strong>
          <p>
            Poranny pomiar dodasz w Dzienniku. Wyniki znajdziesz w monitorze
            bólu.
          </p>
          <button className="text-button" onClick={p.onDiary}>
            Otwórz dziennik →
          </button>
        </div>
        <div className="training-dock">
          <button className="training-primary" onClick={p.onDone}>
            Gotowe <span aria-hidden="true">→</span>
          </button>
          <p>Sesja jest już dostępna w Historii.</p>
        </div>
      </div>
    );
  }
  if (p.session) {
    const s = p.session,
      done = completedGroups(s),
      total = visibleSets(s).length;
    return (
      <div className="training-view">
        <div className="training-section-title">
          <div>
            <p className="training-kicker">TRENING</p>
            <h1>{s.planName ?? "Plan początkowy"}</h1>
          </div>
          <details className="session-menu">
            <summary aria-label="Opcje treningu">•••</summary>
            <div>
              <button
                className="text-button"
                disabled={
                  p.busy ||
                  s.sets.some((row) => row.reps < 1) ||
                  s.sets.every((row) => row.done)
                }
                onClick={() =>
                  p.onChange({
                    ...s,
                    sets: s.sets.map((row) => ({ ...row, done: true })),
                  })
                }
              >
                Zaznacz wszystko
              </button>
              <button
                className="text-button danger"
                disabled={p.busy}
                onClick={p.onDiscard}
              >
                Odrzuć trening
              </button>
            </div>
          </details>
        </div>
        <div className="training-state">
          <span className="live-dot" /> W trakcie{" "}
          <span className="save-state">
            {p.saveFailed
              ? "Błąd zapisu"
              : p.saving
                ? "Zapisywanie…"
                : "Zapisano na urządzeniu"}
          </span>
        </div>
        {p.saveFailed && (
          <div role="alert" className="alert">
            Nie udało się zapisać ostatnich zmian. Pozostaw aplikację otwartą.
            <button onClick={p.onRetry}>Ponów zapis</button>
          </div>
        )}
        <div
          className="training-progress"
          role="progressbar"
          aria-label="Wykonane serie"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={done}
        >
          <span style={{ width: `${(done / total) * 100}%` }} />
        </div>
        <div className="training-progress-caption">
          <span>
            {done}/{total} serii
          </span>
          <span>{sessionExercises(s).length} ćwiczeń</span>
        </div>
        <SessionFields
          key={s.id}
          session={s}
          disabled={p.busy}
          onChange={p.onChange}
          onReplace={p.onReplace}
          compact
          history={p.history}
          onPlans={p.onPlans}
        />
        {sessionExercises(s).length < 30 && (
          <ExercisePicker
            excluded={sessionExercises(s).map((e) => e.id)}
            onPick={(id) => p.onChange(addSessionExercise(s, id))}
          />
        )}
        <details className="training-note">
          <summary>Notatka treningu{s.note ? " •" : ""}</summary>
          <label>
            Notatka treningu
            <textarea
              value={s.note}
              maxLength={2000}
              disabled={p.busy}
              onChange={(ev) => p.onChange({ ...s, note: ev.target.value })}
            />
          </label>
        </details>
        <div className="training-dock">
          <div className="training-completion-actions">
            <button
              className="training-primary"
              disabled={p.busy || p.saveFailed}
              onClick={p.onFinish}
            >
              Zakończ trening <span aria-hidden="true">✓</span>
            </button>
            <button
              type="button"
              className="secondary cancel-training"
              disabled={p.busy}
              onClick={p.onDiscard}
            >
              Anuluj trening
            </button>
          </div>
          <p>Możesz zapisać również niepełny trening.</p>
        </div>
      </div>
    );
  }
  return (
    <div className="training-view training-start">
      <p className="training-kicker">BODY / RECONSTRUCTION</p>
      <h1>Twój trening.</h1>
      <p className="training-subtitle">
        Wybierz plan. Resztę ustawisz w trakcie.
      </p>
      <div className="training-mode" role="group" aria-label="Rodzaj treningu">
        <button
          aria-pressed={!blank}
          className={!blank ? "selected" : ""}
          onClick={() => setBlank(false)}
        >
          Z planu
        </button>
        <button
          aria-pressed={blank}
          className={blank ? "selected" : ""}
          onClick={() => setBlank(true)}
        >
          Pusty trening
        </button>
      </div>
      <div className="training-section-title">
        <h2>{blank ? "Wybierz ćwiczenia" : "Wybierz plan"}</h2>
        <button className="text-button" aria-label="Plany" onClick={p.onPlans}>
          Plany →
        </button>
      </div>
      {!blank && (
        <label className="training-template-label">
          <span className="sr-only">Szablon treningu</span>
          <select
            aria-label="Szablon treningu"
            value={p.workout.id}
            onChange={(ev) => {
              const template = p.templates.find(
                (t) => t.id === ev.target.value,
              );
              if (template) p.onWorkout(withPreviousDoses(template, p.history));
            }}
          >
            {!p.templates.some((t) => t.id === p.workout.id) && (
              <option value={p.workout.id}>{p.workout.name}</option>
            )}
            {p.templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <section className="training-plan-card">
        <div className="training-plan-heading">
          <h2>{selected.name}</h2>
          <p>
            {selected.entries.length} ćwiczeń ·{" "}
            {selected.entries.reduce((sum, e) => sum + e.sets, 0)} serii
          </p>
        </div>
        {selected.entries.map((entry, i) => (
          <div className="training-preview-row" key={entry.exerciseId}>
            <span className="exercise-index">
              {String(i + 1).padStart(2, "0")}
            </span>
            <div>
              <strong>{exerciseById(entry.exerciseId).name}</strong>
              <small>
                {exerciseById(entry.exerciseId).unilateral
                  ? "Na stronę · wspólny wpis L+P"
                  : exerciseById(entry.exerciseId).weightMode === "additional"
                    ? "Ciężar dodatkowy"
                    : "Ciężar całkowity"}
              </small>
            </div>
            <span className="preview-sets">
              {entry.sets} × {entry.reps || "—"}
            </span>
          </div>
        ))}
        {!selected.entries.length && (
          <p className="empty-plan">Dodaj pierwsze ćwiczenie, aby rozpocząć.</p>
        )}
      </section>
      {blank && (
        <ExercisePicker
          excluded={custom.entries.map((e) => e.exerciseId)}
          onPick={(id) =>
            setCustom({
              ...custom,
              entries: [
                ...custom.entries,
                {
                  exerciseId: id,
                  sets: 3,
                  weight: 0,
                  reps: exerciseById(id).reps,
                  note: "",
                },
              ],
            })
          }
        />
      )}
      <details className="preparation-options">
        <summary>Dostosuj ćwiczenia przed startem</summary>
        <PlanComposer
          entries={selected.entries}
          onChange={(entries) => updateSelected({ ...selected, entries })}
        />
      </details>
      <button
        className="training-checkin"
        aria-expanded={monitorOpen}
        onClick={() => setMonitorOpen(!monitorOpen)}
      >
        <span aria-hidden="true">♡</span>
        <span>
          <strong>Jak się dziś czujesz?</strong>
          <small>Otwórz pomiary i monitor bólu</small>
        </span>
        <span aria-hidden="true">{monitorOpen ? "⌃" : "›"}</span>
      </button>
      <div hidden={!monitorOpen} className="training-monitor">
        {p.monitor}
      </div>
      <div className="training-dock">
        <button
          className="training-primary"
          disabled={p.busy || !selected.entries.length}
          onClick={() => p.onBegin(selected)}
        >
          Rozpocznij trening <span aria-hidden="true">→</span>
        </button>
        <p>Ciężary i powtórzenia zmienisz w każdej chwili.</p>
      </div>
    </div>
  );
}
