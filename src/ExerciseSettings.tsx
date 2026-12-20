import { useEffect, useState } from "react";
import { liveQuery } from "dexie";
import { db, updateCustomExercise } from "./db";
import type { CustomExercise } from "./catalog";
import { CreateExercise } from "./CreateExercise";
export function ExerciseSettings() {
  const [entries, setEntries] = useState<CustomExercise[]>([]);
  const [editing, setEditing] = useState<CustomExercise | "new" | null>(null);
  const [archived, setArchived] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    const sub = liveQuery(() =>
      db.customExercises.orderBy("name").toArray(),
    ).subscribe({
      next: setEntries,
      error: () => setError("Nie można odczytać biblioteki."),
    });
    return () => sub.unsubscribe();
  }, []);
  async function archive(entry: CustomExercise) {
    setBusy(true);
    setError("");
    try {
      await updateCustomExercise({ ...entry, archived: !entry.archived });
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Nie udało się zapisać ćwiczenia.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel" aria-label="Własne ćwiczenia">
      <h2>Własne ćwiczenia</h2>
      <p>
        Edytuj swoją bibliotekę. Archiwum ukrywa ćwiczenie w wyborze nowych
        pozycji; zapisane plany i historia pozostają dostępne.
      </p>
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      {editing ? (
        <CreateExercise
          key={editing === "new" ? "new" : editing.id}
          selectAfterCreate={false}
          initialName={editing === "new" ? "" : editing.name}
          existing={editing === "new" ? undefined : editing}
          onCreated={() => setEditing(null)}
          onCancel={() => setEditing(null)}
        />
      ) : (
        <>
          <div className="actions">
            <button type="button" onClick={() => setEditing("new")}>
              Utwórz własne ćwiczenie
            </button>
            <button
              type="button"
              className="secondary"
              aria-pressed={archived}
              onClick={() => setArchived(!archived)}
            >
              {archived ? "Pokaż aktywne" : "Pokaż archiwum"}
            </button>
          </div>
          {entries
            .filter((e) => !!e.archived === archived)
            .map((e) => (
              <article key={e.id} className="history-row">
                <div>
                  <b>{e.name}</b>
                  <p>
                    {e.equipment} ·{" "}
                    {e.unilateral ? "Jednostronnie" : "Obustronnie"}
                  </p>
                </div>
                <div className="actions">
                  <button
                    className="text-button"
                    disabled={busy}
                    onClick={() => setEditing(e)}
                    aria-label={`Edytuj ćwiczenie: ${e.name}`}
                  >
                    Edytuj
                  </button>
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={() => archive(e)}
                    aria-label={`${e.archived ? "Przywróć" : "Archiwizuj"} ćwiczenie: ${e.name}`}
                  >
                    {e.archived ? "Przywróć" : "Archiwizuj"}
                  </button>
                </div>
              </article>
            ))}
          {!entries.some((e) => !!e.archived === archived) && (
            <p>
              {archived
                ? "Archiwum jest puste."
                : "Nie masz jeszcze własnych ćwiczeń."}
            </p>
          )}
        </>
      )}
    </section>
  );
}
