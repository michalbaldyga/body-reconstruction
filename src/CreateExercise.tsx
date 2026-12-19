import { useState } from "react";
import { createCustomExercise } from "./db";
export function CreateExercise({
  initialName,
  onCreated,
  onCancel,
}: {
  initialName: string;
  onCreated: (id: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initialName),
    [equipment, setEquipment] = useState("Inny sprzęt"),
    [detail, setDetail] = useState("");
  const [unilateral, setUnilateral] = useState(false),
    [weightMode, setWeightMode] = useState<"total" | "additional">("total");
  const [saving, setSaving] = useState(false),
    [error, setError] = useState("");
  async function save() {
    setError("");
    setSaving(true);
    try {
      const entry = await createCustomExercise({
        name,
        equipment,
        detail,
        unilateral,
        weightMode,
      });
      onCreated(entry.id);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Nie udało się dodać ćwiczenia.",
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <section
      className="custom-exercise-form"
      aria-label="Nowe własne ćwiczenie"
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
      <h3>Nowe własne ćwiczenie</h3>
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
        Nowe ćwiczenie będzie dostępne w bibliotece i kopii danych. Ciężar
        początkowy: 0 kg.
      </p>
      <div className="actions">
        <button
          type="button"
          disabled={saving || !name.trim() || !equipment.trim()}
          onClick={save}
        >
          Zapisz i wybierz ćwiczenie
        </button>
        <button
          type="button"
          disabled={saving}
          className="secondary"
          onClick={onCancel}
        >
          Anuluj tworzenie ćwiczenia
        </button>
      </div>
    </section>
  );
}
