import { useEffect, useRef, useState, type InputHTMLAttributes } from "react";
export function SetNumberInput({
  value,
  onValueChange,
  type: _type,
  onBlur,
  onFocus,
  onKeyDown,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & {
  value: number;
  onValueChange: (value: number) => void;
}) {
  const [draft, setDraft] = useState(value === 0 ? "" : String(value));
  const focused = useRef(false);
  const decimal = props.step !== undefined && String(props.step) !== "1";
  useEffect(() => {
    if (!focused.current) setDraft(value === 0 ? "" : String(value));
  }, [value]);
  return (
    <input
      {...props}
      type="text"
      inputMode={decimal ? "decimal" : "numeric"}
      autoComplete="off"
      role="spinbutton"
      aria-valuenow={value}
      aria-valuemin={Number(props.min ?? 0)}
      aria-valuemax={Number(props.max ?? 500)}
      value={draft}
      onFocus={(event) => {
        focused.current = true;
        onFocus?.(event);
      }}
      onBlur={(event) => {
        focused.current = false;
        setDraft(value === 0 ? "" : String(value));
        onBlur?.(event);
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (
          event.defaultPrevented ||
          !["ArrowUp", "ArrowDown"].includes(event.key)
        )
          return;
        event.preventDefault();
        const step = Number(props.step) || 1;
        const next = Math.min(
          Number(props.max ?? 500),
          Math.max(
            Number(props.min ?? 0),
            Number(
              (value + (event.key === "ArrowUp" ? step : -step)).toFixed(6),
            ),
          ),
        );
        setDraft(String(next));
        onValueChange(next);
      }}
      onChange={(event) => {
        const text = event.target.value;
        if (!(decimal ? /^\d*([.,]\d*)?$/ : /^\d*$/).test(text)) return;
        const number = Number(text.replace(",", "."));
        if (!Number.isFinite(number) && text !== "." && text !== ",") return;
        const next = Number.isFinite(number) ? number : 0;
        if (next < Number(props.min ?? 0) || next > Number(props.max ?? 500))
          return;
        setDraft(text);
        onValueChange(next);
      }}
    />
  );
}
