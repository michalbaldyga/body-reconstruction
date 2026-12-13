import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { db, exportBackup, importBackup } from "./db";
import {
  sites,
  profileAreas,
  areaName,
  addCustomSite,
  type BodyGroup,
  defaultProfile,
  profileSchema,
  painValue,
  logSiteIds,
  exerciseCatalog,
  defaultTemplate,
  templateSchema,
  sessionExercises,
  sessionPlan,
  replaceSessionExercise,
  type WorkoutTemplate,
  day,
  painMonitor,
  newSession,
  withPreviousDoses,
  sessionSchema,
  logSchema,
  backupSchema,
  type PainLog,
  type Session,
} from "./domain";
import "./style.css";
import { SessionFields } from "./SessionFields";
import { Plans, PlanComposer } from "./Plans";
import { PainCharts } from "./PainCharts";
import { AppUpdater } from "./AppUpdater";
import { IntervalTimer } from "./IntervalTimer";
import { Calendar } from "./Calendar";
import {
  visibleSets,
  completedGroups,
  validateHistoricalSession,
} from "./domain";
const localDateTime = (iso: string) => {
  const d = new Date(iso);
  return day(d) + "T" + d.toTimeString().slice(0, 5);
};
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker
    .register(import.meta.env.BASE_URL + "sw.js", {
      scope: import.meta.env.BASE_URL,
      updateViaCache: "none",
    })
    .catch(() => {});
const fmt = (d: string) =>
  new Date(d).toLocaleDateString("pl-PL", { day: "numeric", month: "short" });
function App() {
  const [tab, setTab] = useState("Trening"),
    [logs, setLogs] = useState<PainLog[]>([]),
    [sessions, setSessions] = useState<Session[]>([]),
    [error, setError] = useState(""),
    [ready, setReady] = useState(false),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false);
  const [date, setDate] = useState(day(new Date())),
    [time, setTime] = useState("08:00"),
    [pain, setPain] = useState<Record<number, string>>({}),
    [context, setContext] = useState("spacer"),
    [note, setNote] = useState("");
  const [profile, setProfile] = useState(defaultProfile);
  const selectedSites = profile.monitoredSites;
  const areas = profileAreas(profile);
  const [customAreaName, setCustomAreaName] = useState("");
  const [customAreaGroup, setCustomAreaGroup] = useState<BodyGroup>("upper");
  const [monitorGroup, setMonitorGroup] = useState<BodyGroup>("lower");
  const monitorSites = areas.filter(
    (area) => area.group === monitorGroup && selectedSites.includes(area.id),
  );
  const [templates, setTemplates] = useState<WorkoutTemplate[]>([]);
  const [workout, setWorkout] = useState<WorkoutTemplate>(defaultTemplate);
  const [planDirty, setPlanDirty] = useState(false);
  const [historyDays, setHistoryDays] = useState(30);
  const [measurementLimit, setMeasurementLimit] = useState(10);
  const [trainingLimit, setTrainingLimit] = useState(10);
  const inRange = (value: string) => {
    if (!historyDays) return true;
    const cutoff = new Date();
    cutoff.setHours(0, 0, 0, 0);
    cutoff.setDate(cutoff.getDate() - historyDays + 1);
    return new Date(value).getTime() >= cutoff.getTime();
  };
  const filteredLogs = logs.filter((log) => inRange(log.at));
  const [historyExercise, setHistoryExercise] = useState("");
  const [editing, setEditing] = useState<Session | null>(null);
  const [editStart, setEditStart] = useState(""),
    [editEnd, setEditEnd] = useState("");
  const [editingExisting, setEditingExisting] = useState(false);
  function navigate(next: string) {
    if (next === tab) return;
    if (planDirty && !confirm("Odrzucić niezapisane zmiany planu?")) return;
    setPlanDirty(false);
    if (editing && !confirm("Odrzucić niezapisane zmiany treningu?")) return;
    setEditing(null);
    if (next === "Dziennik") editDate(date);
    setTab(next);
    setNotice("");
    setError("");
  }
  function openSessionEditor(session?: Session, dateValue = day(new Date())) {
    if (session && !session.ended) {
      setTab("Trening");
      return;
    }
    const end =
      dateValue === day(new Date())
        ? new Date()
        : new Date(dateValue + "T13:00:00");
    const start = new Date(end.getTime() - 3600e3);
    const initial = session
      ? structuredClone(session)
      : {
          ...newSession({}, start.toISOString(), workout),
          ended: end.toISOString(),
        };
    if (!session)
      initial.sets = initial.sets.map((row) => ({ ...row, done: true }));
    setEditing(initial);
    setEditingExisting(!!session);
    setEditStart(localDateTime(initial.started));
    setEditEnd(localDateTime(initial.ended!));
    setError("");
    setNotice("");
    setTab("Edytor treningu");
  }
  async function saveHistorical(event: React.FormEvent) {
    event.preventDefault();
    await action(async () => {
      if (!editing) return;
      if (!editStart || !editEnd)
        throw Error("Uzupełnij początek i koniec treningu.");
      const saved = validateHistoricalSession(
        {
          ...editing,
          started: new Date(editStart).toISOString(),
          ended: new Date(editEnd).toISOString(),
          editedAt: new Date().toISOString(),
        },
        sessions,
      );
      await db.sessions.put(saved);
      setEditing(null);
      setTab("Historia");
      setNotice(
        "Trening zapisany. Historia, kalendarz i monitor bólu zostały zaktualizowane.",
      );
    });
  }
  async function removeSession() {
    if (!editing) return;
    await action(async () => {
      if (!confirm("Usunąć ten trening z historii?")) return;
      await db.sessions.delete(editing.id);
      setEditing(null);
      setTab("Historia");
      setNotice("Trening usunięty.");
    });
  }
  async function removePain() {
    await action(async () => {
      const current = logs.find((l) => l.date === date);
      if (current && confirm("Usunąć pomiar bólu z tego dnia?")) {
        await db.logs.delete(current.id);
        setPain({});
        setNotice("Pomiar usunięty.");
      }
    });
  }
  async function refresh() {
    const stored = await db.sessions.orderBy("started").toArray();
    setLogs(await db.logs.orderBy("date").toArray());
    setProfile(
      profileSchema.parse(
        (await db.settings.get("profile")) ?? defaultProfile(),
      ),
    );
    setSessions(stored);
    const savedTemplates = await db.templates.toArray();
    setTemplates(savedTemplates);
    if (!ready) {
      const template =
        savedTemplates.find((t) => t.id === "original-plan") ??
        savedTemplates[0] ??
        defaultTemplate();
      setWorkout(withPreviousDoses(template, stored));
    }
    setReady(true);
  }
  useEffect(() => {
    refresh().catch(() =>
      setError(
        "Nie można otworzyć bazy. Sprawdź ustawienia pamięci przeglądarki.",
      ),
    );
  }, []);
  async function action(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await fn();
      await refresh();
    } catch (e) {
      try {
        await refresh();
      } catch {
        /* Zachowaj pierwotny błąd zapisu. */
      }
      setError(
        e instanceof Error ? e.message : "Nie udało się zapisać danych.",
      );
    } finally {
      setBusy(false);
    }
  }
  const active = sessions.find((s) => !s.ended),
    last = sessions.filter((s) => s.ended).at(-1),
    today = logs.find((l) => l.date === day(new Date()));
  const hours = last
    ? (Date.now() - new Date(last.ended!).getTime()) / 36e5
    : Infinity;
  function editDate(value: string) {
    setDate(value);
    const l = logs.find((x) => x.date === value);
    setPain(
      Object.fromEntries(
        areas.map(({ id }) => {
          const value = painValue(l, id);
          return [id, value === undefined ? "" : String(value)];
        }),
      ),
    );
    setContext(l?.context || "spacer");
    setNote(l?.note || "");
    if (l) setTime(new Date(l.at).toTimeString().slice(0, 5));
  }
  async function savePain(e: React.FormEvent) {
    e.preventDefault();
    await action(async () => {
      if (selectedSites.some((i) => !pain[i]))
        throw Error("Uzupełnij oceny wybranych okolic bólu.");
      const at = new Date(`${date}T${time}:00`);
      if (at.getTime() > Date.now())
        throw Error("Nie zapisuj pomiaru z przyszłości.");
      const prior = logs.find((l) => l.date === date);
      const savedSites = [
        ...new Set([...selectedSites, ...(prior ? logSiteIds(prior) : [])]),
      ];
      const l = logSchema.parse({
        id: prior?.id || crypto.randomUUID(),
        date,
        at: at.toISOString(),
        siteIds: savedSites,
        values: savedSites.map((i) =>
          pain[i] ? Number(pain[i]) : painValue(prior, i)!,
        ),
        context,
        note,
      });
      if (
        prior &&
        !confirm(
          "Zastąpić wpis z tego dnia? Monitor bólu zostanie zaktualizowany.",
        )
      )
        return;
      await db.logs.put(l);
      setNotice("Pomiar zapisany na tym urządzeniu.");
    });
  }
  async function begin() {
    await action(async () => {
      const selected = templateSchema.parse(workout);
      await db.sessions.add(
        sessionSchema.parse(newSession({}, new Date().toISOString(), selected)),
      );
    });
  }
  async function updateTraining(next: Session) {
    await action(async () => {
      const validated = sessionSchema.parse(next);
      setSessions((stored) =>
        stored.map((row) => (row.id === validated.id ? validated : row)),
      );
      await db.sessions.put(validated);
    });
  }
  async function download() {
    await action(async () => {
      const data = await exportBackup();
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = `rehab-${day(new Date())}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      localStorage.setItem("rehab-last-backup", data.exportedAt);
      setNotice(
        "Eksport przygotowany. Sprawdź, czy plik został zapisany w Plikach / Pobranych.",
      );
    });
  }
  async function load(file: File) {
    await action(async () => {
      if (file.size > 20 * 1024 * 1024)
        throw Error("Plik jest zbyt duży (limit 20 MB).");
      const data = backupSchema.parse(JSON.parse(await file.text()));
      if (
        !confirm(
          `Plik zawiera ${data.logs.length} wpisów i ${data.sessions.length} treningów. ZASTĄPI całą lokalną bazę. Najpierw wyeksportuj obecną kopię. Kontynuować?`,
        )
      )
        return;
      await importBackup(data);
      const restored = await db.templates.toArray();
      setWorkout(structuredClone(restored[0] ?? defaultTemplate()));
      setNotice("Kopia odtworzona.");
    });
  }
  return (
    <div className="shell">
      <aside>
        <a className="brand" href="#" onClick={(e) => e.preventDefault()}>
          <span className="brand-icon">↗</span> Body
          <br />
          <span>Reconstruction</span>
        </a>
        <p className="eyebrow">TWÓJ PROCES. TWOJE TEMPO.</p>
        <nav>
          {["Trening", "Monitor", "Zegar HSR", "Ustawienia"].map((t, i) => (
            <button
              key={t}
              aria-label={t}
              className={
                tab === t ||
                (t === "Monitor" &&
                  [
                    "Historia",
                    "Dziennik",
                    "Kalendarz",
                    "Edytor treningu",
                  ].includes(tab)) ||
                (t === "Trening" && tab === "Plany")
                  ? "selected"
                  : ""
              }
              onClick={() => navigate(t === "Monitor" ? "Historia" : t)}
            >
              <span>{["↗", "◷", "◴", "◎"][i]}</span>
              {t}
            </button>
          ))}
        </nav>
        <div className="local">
          <i /> Dane na tym urządzeniu
          <small>Wersja 0.3 · bez konta i chmury</small>
        </div>
      </aside>
      <main>
        <header>
          <span>REHABILITACJA / {tab.toUpperCase()}</span>
          <span>
            {new Date().toLocaleDateString("pl-PL", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </span>
        </header>
        {error && (
          <div role="alert" className="alert">
            {error}
          </div>
        )}
        {notice && (
          <div role="status" className="notice">
            {notice}
          </div>
        )}
        {!ready ? (
          <p>Otwieranie lokalnej bazy…</p>
        ) : (
          <>
            <IntervalTimer visible={tab === "Zegar HSR"} />
            {["Historia", "Dziennik", "Kalendarz"].includes(tab) && (
              <>
                <h1>Monitor</h1>
                <div className="actions subnav" aria-label="Widoki monitora">
                  {["Historia", "Dziennik", "Kalendarz"].map((view) => (
                    <button
                      key={view}
                      className={tab === view ? "" : "secondary"}
                      onClick={() => navigate(view)}
                    >
                      {view}
                    </button>
                  ))}
                </div>
              </>
            )}
            {["Trening", "Plany"].includes(tab) && (
              <div className="actions subnav" aria-label="Widoki treningu">
                {["Trening", "Plany"].map((view) => (
                  <button
                    key={view}
                    className={tab === view ? "" : "secondary"}
                    onClick={() => navigate(view)}
                  >
                    {view === "Trening" ? "Bieżący trening" : view}
                  </button>
                ))}
              </div>
            )}
            {tab === "Ustawienia" && (
              <>
                <h1>Ustawienia</h1>
                <h2>Profil</h2>
                <section className="panel profile-panel">
                  <h2>Monitorowane okolice</h2>
                  <p>
                    Wybierz obszary do dziennika i wykresów. Zmiany zapisują się
                    automatycznie.
                  </p>
                  <p className="footnote">
                    Odznaczenie obszaru zachowuje jego historię. Wybierz
                    przynajmniej jeden.
                  </p>
                  {["Dół ciała", "Góra ciała"].map((group, groupIndex) => (
                    <fieldset
                      key={group}
                      className="monitor-options"
                      disabled={busy}
                    >
                      <legend>{group}</legend>
                      {areas.map(
                        ({ name: label, id: i, group: areaGroup }) =>
                          areaGroup ===
                            (groupIndex === 0 ? "lower" : "upper") && (
                            <label key={i} className="monitor-option">
                              <span>{label}</span>
                              <input
                                type="checkbox"
                                checked={selectedSites.includes(i)}
                                onChange={() =>
                                  action(async () => {
                                    const next = profileSchema.parse({
                                      ...profile,
                                      monitoredSites: selectedSites.includes(i)
                                        ? selectedSites.filter((id) => id !== i)
                                        : [...selectedSites, i].sort(
                                            (a, b) => a - b,
                                          ),
                                    });
                                    setProfile(next);
                                    await db.settings.put(next);
                                  })
                                }
                                disabled={
                                  selectedSites.length === 1 &&
                                  selectedSites.includes(i)
                                }
                              />
                            </label>
                          ),
                      )}
                    </fieldset>
                  ))}
                </section>
                <form
                  className="panel profile-panel"
                  onSubmit={(event) => {
                    event.preventDefault();
                    action(async () => {
                      const next = addCustomSite(
                        profile,
                        customAreaName,
                        customAreaGroup,
                      );
                      setProfile(next);
                      await db.settings.put(next);
                      setCustomAreaName("");
                      setNotice("Obszar dodany do monitorowania.");
                    });
                  }}
                >
                  <h2>Dodaj własny obszar</h2>
                  <div className="custom-area-fields">
                    <label>
                      Nazwa obszaru
                      <input
                        required
                        maxLength={80}
                        value={customAreaName}
                        onChange={(event) =>
                          setCustomAreaName(event.target.value)
                        }
                        placeholder="Np. lewe przedramię"
                      />
                    </label>
                    <label>
                      Część ciała
                      <select
                        aria-label="Część ciała"
                        value={customAreaGroup}
                        onChange={(event) =>
                          setCustomAreaGroup(event.target.value as BodyGroup)
                        }
                      >
                        <option value="upper">Góra ciała</option>
                        <option value="lower">Dół ciała</option>
                      </select>
                    </label>
                    <button
                      disabled={
                        busy ||
                        !customAreaName.trim() ||
                        profile.customSites.length >= 100
                      }
                    >
                      Dodaj obszar
                    </button>
                  </div>
                </form>
              </>
            )}
            {tab === "Dziennik" && (
              <>
                <h1>Poranny check-in</h1>
                <p className="intro">
                  Raz dziennie, najlepiej o 08:00. Oceniaj osobno każdą okolicę.
                  Listę zmienisz w Ustawieniach.
                </p>
                <form onSubmit={savePain} className="panel">
                  <div className="grid two">
                    <label>
                      Dzień
                      <input
                        required
                        type="date"
                        max={day(new Date())}
                        value={date}
                        onChange={(e) => editDate(e.target.value)}
                      />
                    </label>
                    <label>
                      Godzina pomiaru
                      <input
                        required
                        type="time"
                        value={time}
                        onChange={(e) => setTime(e.target.value)}
                      />
                    </label>
                  </div>
                  {selectedSites.map((i) => {
                    const s = areaName(profile, i);
                    return (
                      <label className="pain-row" key={s}>
                        <span>{s}</span>
                        <select
                          required
                          value={pain[i] ?? ""}
                          onChange={(e) =>
                            setPain((v) => ({ ...v, [i]: e.target.value }))
                          }
                        >
                          <option value="">Wybierz 0–10</option>
                          {Array.from({ length: 11 }, (_, n) => (
                            <option key={n} value={n}>
                              {n} / 10
                            </option>
                          ))}
                        </select>
                      </label>
                    );
                  })}
                  <label>
                    Kontekst pomiaru
                    <select
                      value={context}
                      onChange={(e) => setContext(e.target.value)}
                    >
                      <option value="spacer">Spacer</option>
                      <option value="ćwiczenie">Ćwiczenie</option>
                      <option value="spoczynek">Spoczynek</option>
                      <option value="inne">Inne</option>
                      <option value="">Nie podano</option>
                    </select>
                  </label>
                  <label>
                    Notatka (opcjonalnie)
                    <textarea
                      maxLength={2000}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Np. dłuższy spacer, zmiana czynności, sztywność…"
                    />
                  </label>
                  <div className="actions">
                    <button disabled={busy}>Zapisz pomiar</button>
                    {logs.some((l) => l.date === date) && (
                      <button
                        type="button"
                        className="secondary"
                        disabled={busy}
                        onClick={removePain}
                      >
                        Usuń pomiar
                      </button>
                    )}
                  </div>
                  <p className="footnote">
                    Stała godzina nie oznacza 24 godzin od treningu. Przy
                    większym skoku zapisz dodatkową informację w notatce i
                    sprawdź czas utrzymywania się reakcji.
                  </p>
                </form>
              </>
            )}
            {tab === "Trening" && (
              <>
                <h1>{active ? "Twój trening trwa" : "Następny trening"}</h1>
                <p className="intro">
                  {active
                    ? "Każda zmiana jest zapisywana na urządzeniu. Możesz zamknąć aplikację i wrócić."
                    : "Sprawdź monitor bólu i ustaw dawki. Jeden wpis serii dotyczy obu stron."}
                </p>
                {active ? (
                  <>
                    <p className="badge">
                      {active.planName ?? "Plan początkowy"} · Rozpoczęto{" "}
                      {new Date(active.started).toLocaleString("pl-PL")} ·{" "}
                      {completedGroups(active)}/{visibleSets(active).length}{" "}
                      serii
                    </p>
                    <div className="actions">
                      <button
                        disabled={busy || active.sets.every((row) => row.done)}
                        onClick={() =>
                          updateTraining({
                            ...active,
                            sets: active.sets.map((row) => ({
                              ...row,
                              done: true,
                            })),
                          })
                        }
                      >
                        Zaznacz wszystko
                      </button>
                    </div>
                    <SessionFields
                      session={active}
                      disabled={busy}
                      onChange={updateTraining}
                      onReplace={(from, to) =>
                        action(async () => {
                          if (
                            active.sets.some(
                              (row) => row.exerciseId === from && row.done,
                            ) &&
                            !confirm(
                              "Zamiana usunie wykonane serie tego ćwiczenia z bieżącego treningu. Kontynuować?",
                            )
                          )
                            return;
                          await db.sessions.put(
                            replaceSessionExercise(active, from, to),
                          );
                        })
                      }
                    />
                    <div className="actions">
                      <button
                        disabled={
                          busy || active.sets.some((x) => !x.done || x.reps < 1)
                        }
                        onClick={() =>
                          action(async () => {
                            await db.sessions.put(
                              sessionSchema.parse({
                                ...active,
                                ended: new Date().toISOString(),
                              }),
                            );
                            setWorkout(
                              withPreviousDoses(workout, [
                                ...sessions.filter((s) => s.id !== active.id),
                                { ...active, ended: new Date().toISOString() },
                              ]),
                            );
                            setNotice(
                              "Trening ukończony. Zapisz reakcję następnego ranka.",
                            );
                          })
                        }
                      >
                        Zakończ trening
                      </button>
                      <button
                        className="secondary"
                        disabled={busy}
                        onClick={() =>
                          action(async () => {
                            if (
                              confirm("Usunąć rozpoczęty trening i jego serie?")
                            )
                              await db.sessions.delete(active.id);
                          })
                        }
                      >
                        Odrzuć trening
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="notice">
                      {last
                        ? `Od ostatniego treningu minęło ${Math.floor(hours)} h.`
                        : "Brak poprzednich treningów."}
                    </div>
                    <section
                      className="panel"
                      aria-label="Monitor bólu po ostatnim treningu"
                    >
                      <h2>Monitor bólu po ostatnim treningu</h2>
                      <label className="monitor-group-select">
                        Sprawdzana część ciała
                        <select
                          aria-label="Sprawdzana część ciała"
                          value={monitorGroup}
                          onChange={(event) =>
                            setMonitorGroup(event.target.value as BodyGroup)
                          }
                        >
                          <option value="lower">Dół ciała</option>
                          <option value="upper">Góra ciała</option>
                        </select>
                      </label>
                      {!monitorSites.length ? (
                        <p>
                          Nie monitorujesz obszarów tej części ciała. Wybierz je
                          w Ustawieniach.
                        </p>
                      ) : last ? (
                        <>
                          <p>
                            Ostatni trening: {fmt(last.started)}. Pomiary z dnia
                            treningu oraz poranków jeden i dwa dni później
                            (około 24 i 48 h).
                          </p>
                          <div className="grid three">
                            {painMonitor(last, logs).map(
                              ({ date, log }, index) => (
                                <article key={date}>
                                  <h3>
                                    {
                                      [
                                        "Przed treningiem",
                                        "Po około 24 h",
                                        "Po około 48 h",
                                      ][index]
                                    }
                                  </h3>
                                  <p>{fmt(date + "T12:00:00")}</p>
                                  {log ? (
                                    <>
                                      <dl className="reaction-readings">
                                        {monitorSites.map(({ id, name }) => {
                                          const value = painValue(log, id);
                                          return (
                                            <div key={id}>
                                              <dt>{name}: </dt>
                                              <dd
                                                className={
                                                  value === undefined
                                                    ? "missing-reading"
                                                    : ""
                                                }
                                              >
                                                {value === undefined
                                                  ? "Brak danych"
                                                  : `${value} / 10`}
                                              </dd>
                                            </div>
                                          );
                                        })}
                                      </dl>
                                      <p>
                                        Godzina:{" "}
                                        {new Date(log.at).toLocaleTimeString(
                                          "pl-PL",
                                          {
                                            hour: "2-digit",
                                            minute: "2-digit",
                                          },
                                        )}{" "}
                                        · Kontekst:{" "}
                                        {log.context || "Brak danych"}
                                      </p>
                                      {log.note && <p>{log.note}</p>}
                                    </>
                                  ) : (
                                    <p>Brak danych</p>
                                  )}
                                </article>
                              ),
                            )}
                          </div>
                        </>
                      ) : (
                        <p>Brak ukończonego treningu do porównania.</p>
                      )}
                      <p>
                        Samodzielnie wybierz, czy zwiększyć, zmniejszyć, czy
                        pozostawić obciążenie.
                      </p>
                    </section>
                    <section className="panel">
                      <label>
                        Szablon treningu
                        <select
                          value={
                            templates.some((t) => t.id === workout.id)
                              ? workout.id
                              : ""
                          }
                          onChange={(event) => {
                            const template = templates.find(
                              (t) => t.id === event.target.value,
                            );
                            if (
                              template &&
                              confirm(
                                "Wczytać szablon? Bieżące przygotowanie treningu zostanie zastąpione.",
                              )
                            )
                              setWorkout(withPreviousDoses(template, sessions));
                          }}
                        >
                          <option value="" disabled>
                            Własny trening
                          </option>
                          {templates.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <p>
                        Zmiany poniżej dotyczą tylko tego treningu. Szablony
                        edytujesz w sekcji Plany powyżej. Dawki pochodzą z
                        ostatniego ukończonego treningu danego ćwiczenia. Po
                        zamianie ćwiczenia ustaw ciężar i powtórzenia od nowa.
                      </p>
                    </section>
                    <PlanComposer
                      entries={workout.entries}
                      onChange={(entries) =>
                        setWorkout({ ...workout, entries })
                      }
                    />
                    <button
                      disabled={busy || !workout.entries.length}
                      onClick={begin}
                    >
                      Zatwierdź dawki i rozpocznij
                    </button>
                    <p className="footnote">
                      MVP nie rozpoznaje urazów. Nagły silny ból lub utrata
                      funkcji wymagają oceny medycznej; nie czekaj na kolejny
                      wpis.
                    </p>
                  </>
                )}
              </>
            )}
            {tab === "Kalendarz" && (
              <Calendar
                sessions={sessions}
                logs={logs}
                onTraining={(d) => openSessionEditor(undefined, d)}
                onEdit={(s) => openSessionEditor(s)}
                onPain={(d) => {
                  editDate(d);
                  setTab("Dziennik");
                }}
              />
            )}
            {tab === "Edytor treningu" && editing && (
              <>
                <h1>
                  {editingExisting
                    ? "Edytuj trening"
                    : "Dodaj trening historyczny"}
                </h1>
                <p className="intro">
                  Wpisz faktyczne wykonanie. Dane dla lewej i prawej nogi
                  uzupełniasz wspólnie. Zmiany zostaną zapisane dopiero po
                  zatwierdzeniu.
                </p>
                <form onSubmit={saveHistorical}>
                  <section className="panel">
                    <div className="grid two">
                      <label>
                        Początek treningu
                        <input
                          type="datetime-local"
                          required
                          value={editStart}
                          onChange={(e) => setEditStart(e.target.value)}
                        />
                      </label>
                      <label>
                        Koniec treningu
                        <input
                          type="datetime-local"
                          required
                          value={editEnd}
                          onChange={(e) => setEditEnd(e.target.value)}
                        />
                      </label>
                    </div>
                    <label>
                      Notatka treningu
                      <textarea
                        maxLength={2000}
                        value={editing.note}
                        onChange={(e) =>
                          setEditing({ ...editing, note: e.target.value })
                        }
                      />
                    </label>
                    <p className="footnote">
                      Wpisz rzeczywiste godziny treningu. Przyszłe i nakładające
                      się treningi nie są dozwolone.
                    </p>
                  </section>
                  <SessionFields
                    session={editing}
                    disabled={busy}
                    onChange={setEditing}
                    onReplace={(from, to) => {
                      if (
                        confirm(
                          "Zastąpić ćwiczenie w tym wpisie? Jego serie trzeba będzie uzupełnić ponownie.",
                        )
                      )
                        setEditing(replaceSessionExercise(editing, from, to));
                    }}
                  />
                  <div className="actions">
                    <button disabled={busy}>Zapisz trening</button>
                    <button
                      type="button"
                      className="secondary"
                      disabled={busy}
                      onClick={() => navigate("Historia")}
                    >
                      Anuluj
                    </button>
                    {editingExisting && (
                      <button
                        type="button"
                        className="secondary"
                        disabled={busy}
                        onClick={removeSession}
                      >
                        Usuń trening
                      </button>
                    )}
                  </div>
                </form>
              </>
            )}
            {tab === "Historia" && (
              <>
                <div className="section-title">
                  <h2>Historia procesu</h2>
                  <button onClick={() => openSessionEditor()}>
                    Dodaj trening historyczny
                  </button>
                </div>
                <p className="intro">
                  Twoje rzeczywiste wpisy. Brak pomiaru pozostaje brakiem.
                </p>
                <label>
                  Zakres historii
                  <select
                    value={historyDays}
                    onChange={(event) =>
                      setHistoryDays(Number(event.target.value))
                    }
                  >
                    <option value={7}>Ostatni tydzień</option>
                    <option value={30}>Ostatnie 30 dni</option>
                    <option value={90}>Ostatnie 90 dni</option>
                    <option value={0}>Cała historia</option>
                  </select>
                </label>
                <PainCharts
                  logs={filteredLogs}
                  selectedSites={selectedSites}
                  profile={profile}
                />
                <h2>Pomiary</h2>
                <label>
                  Liczba pomiarów
                  <select
                    value={measurementLimit}
                    onChange={(e) =>
                      setMeasurementLimit(Number(e.target.value))
                    }
                  >
                    {[10, 25, 50, 0].map((n) => (
                      <option key={n} value={n}>
                        {n || "Wszystkie"}
                      </option>
                    ))}
                  </select>
                </label>
                <p className="footnote">
                  W zakresie: {filteredLogs.length} pomiarów
                </p>
                {!!logs.length && !filteredLogs.length && (
                  <p>Brak pomiarów w wybranym zakresie.</p>
                )}
                {!logs.length && (
                  <p>
                    Jeszcze bez pomiarów. Zacznij od dzisiejszego check-inu.
                  </p>
                )}
                {[...filteredLogs]
                  .reverse()
                  .slice(0, measurementLimit || undefined)
                  .map((l) => (
                    <article className="history-row" key={l.id}>
                      <div>
                        <b>
                          {fmt(l.at)} ·{" "}
                          {new Date(l.at).toLocaleTimeString("pl-PL", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </b>
                        <p>
                          {logSiteIds(l)
                            .map(
                              (i) =>
                                `${areaName(profile, i)}: ${painValue(l, i)}`,
                            )
                            .join(" / ")}
                        </p>
                        <small>
                          {l.context || "Bez kontekstu"}{" "}
                          {l.note && `· ${l.note}`}
                        </small>
                      </div>
                      <button
                        className="text-button"
                        onClick={() => {
                          editDate(l.date);
                          setTab("Dziennik");
                        }}
                      >
                        Edytuj
                      </button>
                    </article>
                  ))}
                <h2>Treningi</h2>
                <label>
                  Liczba treningów
                  <select
                    value={trainingLimit}
                    onChange={(e) => setTrainingLimit(Number(e.target.value))}
                  >
                    {[10, 25, 50, 0].map((n) => (
                      <option key={n} value={n}>
                        {n || "Wszystkie"}
                      </option>
                    ))}
                  </select>
                </label>
                {!sessions.length && <p>Jeszcze bez treningów.</p>}
                <label>
                  Filtr ćwiczenia w historii
                  <select
                    aria-label="Filtr ćwiczenia w historii"
                    value={historyExercise}
                    onChange={(event) => setHistoryExercise(event.target.value)}
                  >
                    <option value="">Wszystkie ćwiczenia</option>
                    {exerciseCatalog
                      .filter((e) =>
                        sessions.some((s) =>
                          s.sets.some((row) => row.exerciseId === e.id),
                        ),
                      )
                      .map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.name}
                        </option>
                      ))}
                  </select>
                </label>
                {historyExercise &&
                  !sessions.some((s) =>
                    s.sets.some((row) => row.exerciseId === historyExercise),
                  ) && <p>Brak treningów tego ćwiczenia.</p>}
                {[...sessions]
                  .filter((s) => inRange(s.started))
                  .filter(
                    (s) =>
                      !historyExercise ||
                      s.sets.some((row) => row.exerciseId === historyExercise),
                  )
                  .reverse()
                  .slice(0, trainingLimit || undefined)
                  .map((s) => (
                    <details className="panel" key={s.id}>
                      <summary>
                        {fmt(s.started)} · {s.planName ?? "Plan początkowy"} ·{" "}
                        {s.ended ? "Ukończony" : "W trakcie"} ·{" "}
                        {completedGroups(s)}/{visibleSets(s).length} serii
                      </summary>
                      {sessionExercises(s)
                        .filter(
                          (e) => !historyExercise || e.id === historyExercise,
                        )
                        .map((e) => (
                          <p key={e.id}>
                            <b>{e.name}</b>
                            <br />
                            {sessionPlan(s).find(
                              (entry) => entry.exerciseId === e.id,
                            )?.note && (
                              <span>
                                {
                                  sessionPlan(s).find(
                                    (entry) => entry.exerciseId === e.id,
                                  )?.note
                                }
                                <br />
                              </span>
                            )}
                            {visibleSets(s)
                              .filter((x) => x.exerciseId === e.id)
                              .map(
                                (x) =>
                                  `${e.unilateral ? "L+P" : "Obunóż"} ${x.weight} kg × ${x.reps}${x.done ? " ✓" : ""}`,
                              )
                              .join(" · ")}
                          </p>
                        ))}
                      {s.note && <p>{s.note}</p>}
                      {s.editedAt && (
                        <p className="footnote">
                          Poprawiono:{" "}
                          {new Date(s.editedAt).toLocaleString("pl-PL")}
                        </p>
                      )}
                      <button
                        className="secondary"
                        onClick={() => openSessionEditor(s)}
                      >
                        {s.ended ? "Edytuj trening" : "Wznów trening"}
                      </button>
                    </details>
                  ))}
              </>
            )}
            {tab === "Plany" && (
              <Plans
                templates={templates}
                onDirty={setPlanDirty}
                onSave={async (template) => {
                  await db.templates.put(templateSchema.parse(template));
                  await refresh();
                }}
                onDelete={async (id) => {
                  await db.templates.delete(id);
                  await refresh();
                }}
              />
            )}
            {tab === "Ustawienia" && (
              <>
                <h2>Twoje dane, u Ciebie</h2>
                <p className="intro">
                  Baza jest na tym urządzeniu. Zmiana adresu aplikacji,
                  przeglądarki lub wyczyszczenie pamięci może oznaczać osobną
                  albo pustą bazę.
                </p>
                <section className="panel">
                  <h2>Kopia zapasowa</h2>
                  <p>
                    {logs.length} pomiarów · {sessions.length} treningów ·{" "}
                    {templates.length} planów
                  </p>
                  <p>
                    Ostatni eksport:{" "}
                    {localStorage.getItem("rehab-last-backup")
                      ? new Date(
                          localStorage.getItem("rehab-last-backup")!,
                        ).toLocaleString("pl-PL")
                      : "jeszcze nie wykonano"}
                  </p>
                  <button disabled={busy} onClick={download}>
                    Eksportuj pełną kopię JSON
                  </button>
                  <p>
                    Zapisz pobrany plik w aplikacji Pliki. Eksport obejmuje dane
                    zdrowotne — przechowuj go prywatnie.
                  </p>
                </section>
                <section className="panel">
                  <h2>Odtwórz kopię</h2>
                  <p>
                    Import zastępuje całą bazę po sprawdzeniu pliku i
                    potwierdzeniu.
                  </p>
                  <label>
                    Wybierz plik JSON
                    <input
                      disabled={busy}
                      type="file"
                      accept=".json,application/json"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) load(f);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </section>
                <section className="panel">
                  <h2>Pamięć i instalacja</h2>
                  <button
                    className="secondary"
                    onClick={() =>
                      action(async () => {
                        const granted = await navigator.storage?.persist?.();
                        setNotice(
                          granted
                            ? "Przeglądarka przyznała trwałą pamięć. Nadal wykonuj kopie."
                            : "Trwała pamięć nie została przyznana. Wykonuj regularne kopie.",
                        );
                      })
                    }
                  >
                    Poproś o trwałe przechowywanie
                  </button>
                  <p>
                    Na iPhonie: Safari → Udostępnij → Dodaj do ekranu
                    początkowego. Do instalacji i działania offline potrzebny
                    jest adres HTTPS. Szczegóły testowania znajdziesz w README
                    projektu.
                  </p>
                </section>
                <section className="panel">
                  <h2>Aktualizacja aplikacji</h2>
                  <p>
                    Sprawdź dostępność nowej wersji i odśwież aplikację.
                    Zapisane treningi i plany pozostaną na urządzeniu.
                  </p>
                  <AppUpdater disabled={busy} hasUnsavedChanges={false} />
                </section>
              </>
            )}
          </>
        )}
      </main>
      <footer>
        BODY RECONSTRUCTION <span>Konsekwencja, nie pośpiech.</span>
      </footer>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
