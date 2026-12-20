import { useEffect, useState } from "react";
import { liveQuery } from "dexie";
import type { TimerPreset } from "./timerPresets";
import { db, saveTimerPreset } from "./db";
import { validTimer, type TimerSettings } from "./intervalTimer";
export function TimerPresets({
  settings,
  onSelect,
}: {
  settings: TimerSettings;
  onSelect: (settings: TimerSettings) => void;
}) {
  const [presets, setPresets] = useState<TimerPreset[]>([]);
  useEffect(() => {
    const sub = liveQuery(() =>
      db.timerPresets.orderBy("name").toArray(),
    ).subscribe({
      next: setPresets,
      error: () => setError("Nie można odczytać konfiguracji."),
    });
    return () => sub.unsubscribe();
  }, []);
  const [name, setName] = useState("");
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [message, setMessage] = useState("");
  async function save(update: boolean) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const entry = await saveTimerPreset({
        id: update ? selected : crypto.randomUUID(),
        name,
        settings: { ...settings },
      });
      setSelected(entry.id);
      setName(entry.name);
      setMessage("Konfiguracja zapisana.");
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Nie udało się zapisać konfiguracji.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel timer-presets" aria-label="Konfiguracje HSR">
      <h2>Moje konfiguracje</h2>
      <p>
        Wybierz zapisany rytm lub zapisz bieżące ustawienia pod własną nazwą.
      </p>
      <div className="actions preset-list">
        {presets.map((p) => (
          <button
            key={p.id}
            type="button"
            className={p.id === selected ? "" : "secondary"}
            aria-pressed={p.id === selected}
            disabled={busy}
            onClick={() => {
              onSelect({ ...p.settings });
              setSelected(p.id);
              setName(p.name);
              setError("");
              setMessage(`Wczytano: ${p.name}`);
            }}
          >
            {p.name}
          </button>
        ))}
      </div>
      <details>
        <summary>Zapisz lub zarządzaj konfiguracjami</summary>
        <label>
          Nazwa konfiguracji HSR
          <input
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Np. RDL"
          />
        </label>
        <div className="actions">
          <button
            type="button"
            disabled={busy || !name.trim() || !validTimer(settings)}
            onClick={() => save(false)}
          >
            Zapisz jako nową
          </button>
          {presets.some((p) => p.id === selected) && (
            <>
              <button
                type="button"
                className="secondary"
                disabled={busy || !name.trim() || !validTimer(settings)}
                onClick={() => save(true)}
              >
                Zaktualizuj konfigurację
              </button>
              <button
                type="button"
                className="text-button danger"
                disabled={busy}
                onClick={async () => {
                  if (!confirm("Usunąć wybraną konfigurację HSR?")) return;
                  setBusy(true);
                  setError("");
                  try {
                    await db.timerPresets.delete(selected);
                    setSelected("");
                    setName("");
                    setMessage("Konfiguracja usunięta.");
                  } catch {
                    setError("Nie udało się usunąć konfiguracji.");
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Usuń konfigurację
              </button>
            </>
          )}
        </div>
      </details>
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="notice">
          {message}
        </p>
      )}
    </section>
  );
}
