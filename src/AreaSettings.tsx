import { useState } from "react";
import {
  addCustomSite,
  editArea,
  profileAreas,
  profileSchema,
  type Profile,
  type BodyGroup,
} from "./domain";
export function AreaSettings({
  profile,
  busy,
  onSave,
}: {
  profile: Profile;
  busy: boolean;
  onSave: (next: Profile) => Promise<void>;
}) {
  const [name, setName] = useState(""),
    [group, setGroup] = useState<BodyGroup>("upper");
  const [editing, setEditing] = useState<number | null>(null),
    [editName, setEditName] = useState(""),
    [editGroup, setEditGroup] = useState<BodyGroup>("upper");
  const [error, setError] = useState("");
  const areas = profileAreas(profile),
    archived = profileAreas(profile, true).filter((a) => a.archived);
  async function save(next: () => Profile, after?: () => void) {
    setError("");
    try {
      await onSave(next());
      after?.();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Nie udało się zapisać ustawień.",
      );
    }
  }
  return (
    <>
      <h2>Profil</h2>
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      <section className="panel profile-panel">
        <h2>Monitorowane okolice</h2>
        <p>
          Wybierz obszary do dziennika i wykresów. Zmiany zapisują się
          automatycznie.
        </p>
        <p className="footnote">
          Wybierz przynajmniej jeden obszar. Usunięcie z bieżącej listy
          zachowuje wcześniejsze pomiary w historii.
        </p>
        {["lower", "upper"].map((part) => (
          <fieldset className="monitor-options" key={part} disabled={busy}>
            <legend>{part === "lower" ? "Dół ciała" : "Góra ciała"}</legend>
            {areas
              .filter((a) => a.group === part)
              .map((area) => (
                <div key={area.id} className="area-setting-row">
                  <label className="monitor-option">
                    <span>{area.name}</span>
                    <input
                      type="checkbox"
                      checked={profile.monitoredSites.includes(area.id)}
                      disabled={
                        profile.monitoredSites.length === 1 &&
                        profile.monitoredSites.includes(area.id)
                      }
                      onChange={() =>
                        save(() =>
                          profileSchema.parse({
                            ...profile,
                            monitoredSites: profile.monitoredSites.includes(
                              area.id,
                            )
                              ? profile.monitoredSites.filter(
                                  (id) => id !== area.id,
                                )
                              : [...profile.monitoredSites, area.id].sort(
                                  (a, b) => a - b,
                                ),
                          }),
                        )
                      }
                    />
                  </label>
                  <div className="area-setting-actions">
                    <button
                      type="button"
                      className="text-button"
                      aria-label={`Edytuj obszar: ${area.name}`}
                      onClick={() => {
                        setEditing(area.id);
                        setEditName(area.name);
                        setEditGroup(area.group);
                        setError("");
                      }}
                    >
                      Edytuj
                    </button>
                    <button
                      type="button"
                      className="text-button danger"
                      aria-label={`Usuń obszar: ${area.name}`}
                      disabled={
                        profile.monitoredSites.length === 1 &&
                        profile.monitoredSites.includes(area.id)
                      }
                      onClick={() => {
                        if (
                          confirm(
                            `Usunąć obszar „${area.name}” z bieżącej listy? Historia pomiarów zostanie zachowana.`,
                          )
                        )
                          save(() =>
                            editArea(profile, area.id, {
                              name: area.name,
                              group: area.group,
                              archived: true,
                            }),
                          );
                      }}
                    >
                      Usuń
                    </button>
                  </div>
                  {editing === area.id && (
                    <form
                      className="area-edit-form"
                      onSubmit={(ev) => {
                        ev.preventDefault();
                        save(
                          () =>
                            editArea(profile, area.id, {
                              name: editName,
                              group: editGroup,
                            }),
                          () => setEditing(null),
                        );
                      }}
                    >
                      <label>
                        Nowa nazwa obszaru
                        <input
                          autoFocus
                          required
                          maxLength={80}
                          value={editName}
                          onChange={(ev) => setEditName(ev.target.value)}
                        />
                      </label>
                      <label>
                        Nowa część ciała
                        <select
                          value={editGroup}
                          onChange={(ev) =>
                            setEditGroup(ev.target.value as BodyGroup)
                          }
                        >
                          <option value="upper">Góra ciała</option>
                          <option value="lower">Dół ciała</option>
                        </select>
                      </label>
                      <div className="actions">
                        <button disabled={busy}>Zapisz obszar</button>
                        <button
                          type="button"
                          className="secondary"
                          onClick={() => setEditing(null)}
                        >
                          Anuluj edycję obszaru
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              ))}
          </fieldset>
        ))}
      </section>
      <form
        className="panel profile-panel"
        onSubmit={(ev) => {
          ev.preventDefault();
          save(
            () => addCustomSite(profile, name, group),
            () => setName(""),
          );
        }}
      >
        <h2>Dodaj własny obszar</h2>
        <div className="custom-area-fields">
          <label>
            Nazwa obszaru
            <input
              disabled={busy}
              required
              maxLength={80}
              value={name}
              onChange={(ev) => setName(ev.target.value)}
              placeholder="Np. lewe przedramię"
            />
          </label>
          <label>
            Część ciała
            <select
              disabled={busy}
              aria-label="Część ciała"
              value={group}
              onChange={(ev) => setGroup(ev.target.value as BodyGroup)}
            >
              <option value="upper">Góra ciała</option>
              <option value="lower">Dół ciała</option>
            </select>
          </label>
          <button
            disabled={busy || !name.trim() || profile.customSites.length >= 100}
          >
            Dodaj obszar
          </button>
        </div>
      </form>
      {!!archived.length && (
        <section className="panel archived-areas" aria-label="Usunięte obszary">
          <h2>Usunięte z bieżącej listy</h2>
          <p>
            Wcześniejsze pomiary pozostają w historii. Obszar możesz przywrócić.
          </p>
          {archived.map((area) => (
            <div className="archived-area" key={area.id}>
              <span>{area.name}</span>
              <button
                type="button"
                className="text-button"
                disabled={busy}
                aria-label={`Przywróć obszar: ${area.name}`}
                onClick={() =>
                  save(() =>
                    editArea(profile, area.id, {
                      name: area.name,
                      group: area.group,
                      archived: false,
                    }),
                  )
                }
              >
                Przywróć
              </button>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
