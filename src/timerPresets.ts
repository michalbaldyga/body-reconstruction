import { z } from "zod";
import { validTimer } from "./intervalTimer";
const seconds = z.number().int().min(0).max(3600);
export const timerSettingsSchema = z
  .object({
    prepare: seconds,
    move1: seconds,
    hold: seconds,
    move2: seconds,
    reps: z.number().int().min(1).max(100),
    sets: z.number().int().min(1).max(100),
    rest: seconds,
    sideRest: seconds,
    sound: z.boolean(),
    unilateral: z.boolean(),
  })
  .refine(
    validTimer,
    "Przynajmniej jedna faza ruchu musi trwać dłużej niż 0 sekund.",
  );
export const timerPresetSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(80),
  settings: timerSettingsSchema,
});
export type TimerPreset = z.infer<typeof timerPresetSchema>;
