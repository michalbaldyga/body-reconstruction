import "fake-indexeddb/auto";
import { beforeEach, it, expect } from "vitest";
import { db, saveTimerPreset, exportBackup, importBackup } from "./db";
import { backupSchema } from "./domain";
import { timerDefaults } from "./intervalTimer";
beforeEach(async () => {
  await db.timerPresets.clear();
});
it("round trips named HSR configurations and rejects invalid imports before replacing data", async () => {
  const entry = await saveTimerPreset({
    id: crypto.randomUUID(),
    name: "RDL",
    settings: { ...timerDefaults, move1: 4 },
  });
  const backup = await exportBackup();
  expect(backup.version).toBe(6);
  expect(backup.timerPresets).toEqual([entry]);
  await db.timerPresets.clear();
  await importBackup(backup);
  expect(await db.timerPresets.toArray()).toEqual([entry]);
  await expect(
    importBackup({
      ...backup,
      timerPresets: [{ ...entry, settings: { ...entry.settings, reps: 0 } }],
    }),
  ).rejects.toThrow();
  expect(await db.timerPresets.toArray()).toEqual([entry]);
  expect(backupSchema.safeParse({ ...backup, version: 5 }).success).toBe(false);
  expect(
    backupSchema.safeParse({ ...backup, timerPresets: [entry, entry] }).success,
  ).toBe(false);
  await expect(
    saveTimerPreset({ ...entry, id: crypto.randomUUID(), name: "rdl" }),
  ).rejects.toThrow(/już istnieje/);
});
it("imports v5 without inventing presets and clears replaced presets", async () => {
  await saveTimerPreset({
    id: crypto.randomUUID(),
    name: "Wspięcia",
    settings: timerDefaults,
  });
  const { timerPresets: _, ...backup } = await exportBackup();
  await importBackup({ ...backup, version: 5 });
  expect(await db.timerPresets.count()).toBe(0);
});
