import { useEffect, useState } from "react";
export function usePreference<T>(
  key: string,
  fallback: T,
  valid: (value: unknown) => value is T,
) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved: unknown = JSON.parse(
        localStorage.getItem("rehab-preference-" + key) || "null",
      );
      return valid(saved) ? saved : fallback;
    } catch {
      return fallback;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem("rehab-preference-" + key, JSON.stringify(value));
    } catch {
      /* Preferences are optional; diary writes use IndexedDB. */
    }
  }, [key, value]);
  return [value, setValue] as const;
}
export const isString = (value: unknown): value is string =>
  typeof value === "string";
export const isAreaId = (value: unknown): value is number =>
  Number.isInteger(value) && Number(value) >= 0;
export const isHistoryRange = (value: unknown): value is number =>
  [0, 7, 30, 90].includes(value as number);
