import type { CustomExercise } from "./catalog";
import { useState } from "react";
import { createCustomExercise, updateCustomExercise } from "./db";
export function CreateExercise({
  initialName,
  existing,
  selectAfterCreate = true,
  onCreated,
  onCancel,
}: {
  initialName: string;
  existing?: CustomExercise;
  selectAfterCreate?: boolean;
  onCreated: (id: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initialName),
    [equipment, setEquipment] = useState(existing?.equipment ?? "Inny sprzęt"),
    [detail, setDetail] = useState(existing?.detail ?? "");
  const [unilateral, setUnilateral] = useState(existing?.unilateral ?? false),
    [weightMode, setWeightMode] = useState<"total" | "additional">(
      existing?.weightMode ?? "total",
    );
  const [saving, setSaving] = useState(false),
    [error, setError] = useState("");
  async function save() {
    setError("");
    setSaving(true);
    try {
      const values = {
        name,
        equipment,
        detail,
        unilateral,
        weightMode,
      };
      if (existing) {
        await updateCustomExercise({ ...existing, ...values });
        onCreated(existing.id);
      } else {
        const entry = await createCustomExercise(values);
        onCreated(entry.id);
      }
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Nie udało się zapisać ćwiczenia.",
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <section
      className="custom-exercise-form"
      aria-label={
        existing ? "Edytuj własne ćwiczenie" : "Nowe własne ćwiczenie"
      }
      onKeyDown={(event) => {
        if (
          event.key === "Enter" &&
          !event.nativeEvent.isComposing &&
          event.target instanceof HTMLInputElement
        ) {
          event.preventDefault();
          if (!saving && name.trim() && equipment.trim()) save();
        }
      }}
    >
      <h3>{existing ? "Edytuj własne ćwiczenie" : "Nowe własne ćwiczenie"}</h3>
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      <label>
        Nazwa ćwiczenia
        <input
          autoFocus
          maxLength={100}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label>
        Sprzęt własnego ćwiczenia
        <input
          maxLength={80}
          value={equipment}
          onChange={(e) => setEquipment(e.target.value)}
        />
      </label>
      <div className="grid two">
        <label>
          Sposób wykonania
          <select
            value={unilateral ? "single" : "both"}
            onChange={(e) => setUnilateral(e.target.value === "single")}
          >
            <option value="both">Obustronnie</option>
            <option value="single">Jednostronnie · wspólny wpis L+P</option>
          </select>
        </label>
        <label>
          Znaczenie ciężaru
          <select
            value={weightMode}
            onChange={(e) =>
              setWeightMode(e.target.value as "total" | "additional")
            }
          >
            <option value="total">Całkowity ciężar (kg)</option>
            <option value="additional">Dodatkowe obciążenie (kg)</option>
          </select>
        </label>
      </div>
      <label>
        Opis ćwiczenia
        <textarea
          maxLength={1000}
          value={detail}
          onChange={(e) => setDetail(e.target.value)}
          placeholder="Np. ustawienie maszyny lub sposób wykonania"
        />
      </label>
      <p className="footnote">
        {existing
          ? "Zmiany dotyczą przyszłych treningów. Dotychczasowe wpisy zachowają nazwę i sposób wykonania z dnia treningu."
          : "Nowe ćwiczenie będzie dostępne w bibliotece i kopii danych. Ciężar początkowy: 0 kg."}
      </p>
      <div className="actions">
        <button
          type="button"
          disabled={saving || !name.trim() || !equipment.trim()}
          onClick={save}
        >
          {existing
            ? "Zapisz zmiany ćwiczenia"
            : selectAfterCreate
              ? "Zapisz i wybierz ćwiczenie"
              : "Zapisz ćwiczenie"}
        </button>
        <button
          type="button"
          disabled={saving}
          className="secondary"
          onClick={onCancel}
        >
          {existing ? "Anuluj edycję ćwiczenia" : "Anuluj tworzenie ćwiczenia"}
        </button>
      </div>
    </section>
  );
}
