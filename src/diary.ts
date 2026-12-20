import { logSchema, logSiteIds, painValue, type PainLog } from "./domain";
export function assessedPain(
  selectedSites: number[],
  pain: Record<number, string>,
  prior?: PainLog,
) {
  const assessed = selectedSites.filter(
    (id) => pain[id] !== undefined && pain[id] !== "",
  );
  if (!assessed.length) throw Error("Oceń przynajmniej jeden obszar bólu.");
  const siteIds = [
    ...new Set([
      ...assessed,
      ...(prior
        ? logSiteIds(prior).filter((id) => !selectedSites.includes(id))
        : []),
    ]),
  ];
  const values = siteIds.map((id) =>
    selectedSites.includes(id) ? Number(pain[id]) : painValue(prior, id)!,
  );
  // Validate values before the caller writes anything to IndexedDB.
  logSchema.shape.values.parse(values);
  return { siteIds, values };
}
