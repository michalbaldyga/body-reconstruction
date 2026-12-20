import { usePreference, isString, isAreaId } from "./preferences";
import { useRef, useState, type PointerEvent, type KeyboardEvent } from "react";
import {
  areaName,
  exerciseCatalog,
  profileAreas,
  type Profile,
  type Session,
  type PainLog,
} from "./domain";
import { weightSeries, areaPainSeries, chartDay } from "./progression";
const L = 43,
  R = 405,
  T = 32,
  B = 202,
  W = 448,
  H = 238;
export function ProgressChart({
  logs,
  sessions,
  profile,
}: {
  logs: PainLog[];
  sessions: Session[];
  profile: Profile;
}) {
  const [savedExerciseId, setExerciseId] = usePreference(
      "chart-exercise",
      "rdl",
      isString,
    ),
    [savedAreaId, setAreaId] = usePreference("chart-area", 1, isAreaId);
  const availableAreas = profileAreas(profile, true);
  const exerciseId = exerciseCatalog.some((e) => e.id === savedExerciseId)
    ? savedExerciseId
    : "rdl";
  const areaId = availableAreas.some((a) => a.id === savedAreaId)
    ? savedAreaId
    : (availableAreas[0]?.id ?? 1);
  const [showWeight, setShowWeight] = useState(true),
    [showPain, setShowPain] = useState(true),
    [selected, setSelected] = useState<string | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const weights = weightSeries(sessions, exerciseId),
    pain = areaPainSeries(logs, areaId);
  const dates = [
    ...new Set([
      ...(showWeight ? weights.map((p) => p.date) : []),
      ...(showPain ? pain.map((p) => p.date) : []),
    ]),
  ].sort();
  const chosen = selected && dates.includes(selected) ? selected : dates.at(-1);
  const min = chartDay(dates[0] ?? "2000-01-01"),
    max = chartDay(dates.at(-1) ?? "2000-01-01");
  const x = (date: string) =>
    min === max
      ? (L + R) / 2
      : L + ((chartDay(date) - min) / (max - min)) * (R - L);
  const ceiling = Math.max(
    10,
    Math.ceil(Math.max(0, ...weights.map((p) => p.weight)) / 10) * 10,
  );
  const yw = (value: number) => B - (value / ceiling) * (B - T),
    yp = (value: number) => B - (value / 10) * (B - T);
  const selectedWeights = weights.filter((p) => p.date === chosen),
    selectedPain = pain.filter((p) => p.date === chosen);
  const format = (date: string, long = false) =>
    new Date(date + "T12:00:00").toLocaleDateString("pl-PL", {
      day: "numeric",
      month: long ? "long" : "short",
      ...(long ? { year: "numeric" } : {}),
    });
  function selectAt(event: PointerEvent<SVGSVGElement>) {
    const matrix = svg.current?.getScreenCTM();
    if (!matrix || !dates.length) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
      matrix.inverse(),
    );
    setSelected(
      dates.reduce(
        (best, date) =>
          Math.abs(x(date) - point.x) < Math.abs(x(best) - point.x)
            ? date
            : best,
        dates[0],
      ),
    );
  }
  function key(event: KeyboardEvent<SVGSVGElement>) {
    if (!dates.length) return;
    let i = Math.max(0, dates.indexOf(chosen!));
    if (["ArrowLeft", "ArrowDown"].includes(event.key)) i--;
    else if (["ArrowRight", "ArrowUp"].includes(event.key)) i++;
    else if (event.key === "Home") i = 0;
    else if (event.key === "End") i = dates.length - 1;
    else return;
    event.preventDefault();
    setSelected(dates[Math.max(0, Math.min(dates.length - 1, i))]);
  }
  const description = chosen
    ? `${format(chosen, true)}. Ciężar: ${selectedWeights.length ? selectedWeights.map((p) => `${p.weight} kg`).join(", ") : "brak danych"}. Ból: ${selectedPain.length ? selectedPain.map((p) => `${p.value}/10`).join(", ") : "brak danych"}`
    : "Brak danych";
  return (
    <section className="panel progression-panel" aria-label="Ciężar i ból">
      <div className="section-title">
        <h2>Ciężar i ból</h2>
        <span className="chart-badge">Wspólna oś dat</span>
      </div>
      <p>Ciężar z treningów · ból z Dziennika.</p>
      <div className="grid two">
        <label>
          Ćwiczenie na wykresie
          <select
            value={exerciseId}
            onChange={(e) => {
              setExerciseId(e.target.value);
              setSelected(null);
            }}
          >
            {exerciseCatalog.map((e) => (
              <option key={e.id} value={e.id}>
                {e.id === "rdl" ? "RDL · Rumuński martwy ciąg" : e.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Obszar bólu na wykresie
          <select
            value={areaId}
            onChange={(e) => {
              setAreaId(Number(e.target.value));
              setSelected(null);
            }}
          >
            {availableAreas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
                {a.archived ? " · archiwum" : ""}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="chart-series-toggles">
        <label>
          <input
            type="checkbox"
            checked={showWeight}
            onChange={(e) => setShowWeight(e.target.checked)}
          />
          <span className="weight-legend">Ciężar · kg</span>
        </label>
        <label>
          <input
            type="checkbox"
            checked={showPain}
            onChange={(e) => setShowPain(e.target.checked)}
          />
          <span className="pain-legend">
            {areaName(profile, areaId)} · ból 0–10
          </span>
        </label>
      </div>
      <p className="footnote">
        Największy ciężar wykonanej serii. Skale: kg po lewej, ból po prawej.
      </p>
      {!dates.length ? (
        <p className="chart-empty">
          {!showWeight && !showPain
            ? "Włącz co najmniej jedną serię danych."
            : "Brak danych dla tego wyboru w wybranym zakresie."}
        </p>
      ) : (
        <>
          <div
            className="progression-reading"
            aria-live="polite"
            aria-atomic="true"
          >
            <strong>{format(chosen!, true)}</strong>
            <div>
              <span className="weight-legend">
                Ciężar:{" "}
                {showWeight && selectedWeights.length
                  ? selectedWeights.map((p) => `${p.weight} kg`).join(" / ")
                  : "brak danych"}
              </span>
              <span className="pain-legend">
                Ból:{" "}
                {showPain && selectedPain.length
                  ? selectedPain.map((p) => `${p.value}/10`).join(" / ")
                  : "brak danych"}
              </span>
            </div>
          </div>
          <svg
            ref={svg}
            className="progression-svg"
            viewBox={`0 0 ${W} ${H}`}
            role="slider"
            tabIndex={0}
            aria-label="Wspólny wykres ciężaru i bólu"
            aria-valuemin={0}
            aria-valuemax={dates.length - 1}
            aria-valuenow={dates.indexOf(chosen!)}
            aria-valuetext={description}
            onKeyDown={key}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              selectAt(e);
            }}
            onPointerMove={selectAt}
          >
            <title>
              Ciężar wybranego ćwiczenia i ból wybranego obszaru według dat
            </title>
            <text x={L} y={15} className="weight-axis">
              Ciężar (kg)
            </text>
            <text x={R} y={15} textAnchor="end" className="pain-axis">
              Ból (0–10)
            </text>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <g key={i}>
                <line
                  className="chart-grid"
                  x1={L}
                  x2={R}
                  y1={B - (i / 5) * (B - T)}
                  y2={B - (i / 5) * (B - T)}
                />
                <text
                  x={L - 8}
                  y={B - (i / 5) * (B - T) + 4}
                  textAnchor="end"
                  className="weight-axis"
                >
                  {showWeight ? Number(((ceiling * i) / 5).toFixed(1)) : ""}
                </text>
                <text
                  x={R + 8}
                  y={B - (i / 5) * (B - T) + 4}
                  className="pain-axis"
                >
                  {showPain ? i * 2 : ""}
                </text>
              </g>
            ))}
            <line
              x1={x(chosen!)}
              x2={x(chosen!)}
              y1={T}
              y2={B}
              className="chart-cursor"
            />
            {showWeight &&
              weights.map((p, i) => (
                <g key={p.id}>
                  {i > 0 && (
                    <line
                      className="weight-line"
                      x1={x(weights[i - 1].date)}
                      y1={yw(weights[i - 1].weight)}
                      x2={x(p.date)}
                      y2={yw(p.weight)}
                    />
                  )}
                  <circle
                    className="weight-point"
                    data-date={p.date}
                    data-value={p.weight}
                    cx={x(p.date)}
                    cy={yw(p.weight)}
                    r={p.date === chosen ? 5 : 3.5}
                  />
                </g>
              ))}
            {showPain &&
              pain.map((p, i) => (
                <g key={p.id}>
                  {i > 0 && (
                    <line
                      className="pain-line"
                      strokeDasharray={
                        chartDay(p.date) - chartDay(pain[i - 1].date) > 86400000
                          ? "4 4"
                          : undefined
                      }
                      x1={x(pain[i - 1].date)}
                      y1={yp(pain[i - 1].value)}
                      x2={x(p.date)}
                      y2={yp(p.value)}
                    />
                  )}
                  <circle
                    className="pain-point"
                    data-date={p.date}
                    data-value={p.value}
                    cx={x(p.date)}
                    cy={yp(p.value)}
                    r={p.date === chosen ? 5 : 3.5}
                  />
                </g>
              ))}
            {[
              ...new Set([
                0,
                Math.floor((dates.length - 1) / 2),
                dates.length - 1,
              ]),
            ].map((i) => (
              <text
                key={i}
                x={x(dates[i])}
                y={B + 23}
                textAnchor={
                  dates.length === 1
                    ? "middle"
                    : i === 0
                      ? "start"
                      : i === dates.length - 1
                        ? "end"
                        : "middle"
                }
              >
                {format(dates[i])}
              </text>
            ))}
          </svg>
          <div className="progression-series-detail">
            {showWeight &&
              selectedWeights.map((p) => (
                <p key={p.id}>
                  <strong>
                    {new Date(p.at).toLocaleTimeString("pl-PL", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </strong>{" "}
                  · wykonane serie:{" "}
                  {p.sets
                    .map((row) => `${row.weight} kg × ${row.reps}`)
                    .join(" / ")}
                </p>
              ))}
            {showPain &&
              selectedPain.map((p) => (
                <p key={p.id}>
                  Dziennik ·{" "}
                  {new Date(p.at).toLocaleTimeString("pl-PL", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}{" "}
                  · {p.context || "bez kontekstu"} · {p.value}/10
                </p>
              ))}
          </div>
          <p className="footnote">
            Wskaż datę palcem lub strzałkami. Brak wpisu nie oznacza zera.
          </p>
        </>
      )}
      {!!dates.length && showWeight && !weights.length && (
        <p className="footnote">
          Brak wykonanych serii tego ćwiczenia w wybranym zakresie.
        </p>
      )}
      {!!dates.length && showPain && !pain.length && (
        <p className="footnote">
          Brak pomiarów wybranego obszaru w tym zakresie.
        </p>
      )}
    </section>
  );
}
