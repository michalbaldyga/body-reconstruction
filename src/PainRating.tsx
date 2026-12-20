export function PainRating({
  name,
  value,
  disabled,
  onChange,
}: {
  name: string;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <fieldset className="pain-rating" disabled={disabled}>
      <legend>
        {name} <small>{value === "" ? "bez oceny" : `${value}/10`}</small>
      </legend>
      <div className="pain-scale" role="group" aria-label={name}>
        {Array.from({ length: 11 }, (_, n) => (
          <button
            key={n}
            type="button"
            aria-label={`${name}: ${n}/10`}
            aria-pressed={value === String(n)}
            className={value === String(n) ? "" : "secondary"}
            onClick={() => onChange(String(n))}
          >
            {n}
          </button>
        ))}
      </div>
      {value !== "" && (
        <button
          className="text-button"
          type="button"
          onClick={() => onChange("")}
          aria-label={`Usuń ocenę: ${name}`}
        >
          Pomiń obszar
        </button>
      )}
    </fieldset>
  );
}
