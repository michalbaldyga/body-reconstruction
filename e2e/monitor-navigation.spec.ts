import { expandTraining } from "./navigation";
import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";

test("nowe menu, limity i zakres historii, średnia, dawki i zaznacz wszystko", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("./");
  await expect(page.locator("aside nav button")).toHaveCount(4);
  await page.getByRole("button", { name: "Ustawienia", exact: true }).click();
  await page.getByRole("button", { name: "Dane", exact: true }).click();
  const logs = Array.from({ length: 40 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - i);
    d.setHours(0, 0, 0, 0);
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return {
      id: String(i),
      date,
      at: d.toISOString(),
      values: [i % 5, 2, 4],
      context: "spacer",
      note: "",
    };
  });
  page.once("dialog", (d) => d.accept());
  await page.locator("input[type=file]").setInputFiles({
    name: "history.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        version: 1,
        exportedAt: new Date().toISOString(),
        logs,
        sessions: [],
      }),
    ),
  });
  await expect(page.getByRole("status")).toContainText("Kopia odtworzona");
  await page.getByRole("button", { name: "Monitor", exact: true }).click();
  await page.getByRole("button", { name: "Historia", exact: true }).click();
  await expect(page.locator(".history-row")).toHaveCount(10);
  await page.getByLabel("Liczba pomiarów").selectOption("0");
  await expect(page.locator(".history-row")).toHaveCount(30);
  await page.getByRole("button", { name: "Ból", exact: true }).click();
  await expect(
    page
      .getByRole("slider", { name: "Pomiar bólu: Achilles", exact: true })
      .locator("circle"),
  ).toHaveCount(30);
  await expect(page.locator('line[aria-label^="Średnia:"]')).toHaveCount(3);
  await page.getByRole("button", { name: "Historia", exact: true }).click();
  await page.getByLabel("Zakres historii").selectOption("7");
  await expect(page.locator(".history-row")).toHaveCount(7);
  await page.getByLabel("Zakres historii").selectOption("0");
  await expect(page.locator(".history-row")).toHaveCount(40);
  await page.getByRole("button", { name: "Kalendarz", exact: true }).click();
  await expect(page.locator(".calendar-grid")).toBeVisible();
  await page.getByRole("button", { name: "Dziennik", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Zapisz pomiar", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Trening", exact: true }).click();
  await expandTraining(page);
  await page.getByRole("button", { name: "Rozpocznij trening" }).click();
  await expect(page.locator(".training-state")).toBeVisible();
  await expandTraining(page);
  const weight = page.getByLabel("Wspięcia na palce seria 1 ciężar", {
    exact: true,
  });
  await weight.fill("17");
  await weight.blur();
  await page.locator(".session-menu > summary").click();
  await page
    .getByRole("button", { name: "Zaznacz wszystko", exact: true })
    .click();
  for (const box of await page.getByRole("checkbox").all())
    await expect(box).toBeChecked();
  await page
    .getByRole("button", { name: "Zakończ trening", exact: true })
    .click();
  await page.reload();
  await page.getByRole("button", { name: "Rozpocznij trening" }).click();
  await expect(page.locator(".training-state")).toBeVisible();
  await expandTraining(page);
  await expect(weight).toHaveValue("17");
  await page.getByRole("button", { name: "Zegar HSR", exact: true }).click();
  await page.getByLabel("Tryb ćwiczenia").selectOption("one");
  await expect(page.getByLabel("Przerwa na zmianę strony")).toHaveValue("10");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByText("Strona 1/2", { exact: false })).toBeVisible();
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1440, height: 1000 },
  ]) {
    await page.setViewportSize(viewport);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `test-results/new-menu-${viewport.width}.png`,
      fullPage: true,
    });
  }
  expect(errors).toEqual([]);
});

test("limity treningów działają po filtrowaniu dat i ćwiczenia", async ({
  page,
}) => {
  const backup = JSON.parse(
    readFileSync("e2e/fixtures/backup-v3.json", "utf8"),
  );
  const original = backup.sessions.find((s: { ended?: string }) => s.ended);
  backup.logs = [];
  backup.sessions = Array.from({ length: 35 }, (_, i) => {
    const started = new Date();
    started.setDate(started.getDate() - i);
    started.setHours(0, 0, 0, 0);
    return {
      ...original,
      id: `session-${i}`,
      started: started.toISOString(),
      ended: new Date(started.getTime() + 1000).toISOString(),
    };
  });
  await page.goto("./");
  await page.getByRole("button", { name: "Ustawienia", exact: true }).click();
  await page.getByRole("button", { name: "Dane", exact: true }).click();
  page.once("dialog", (d) => d.accept());
  await page.locator("input[type=file]").setInputFiles({
    name: "sessions.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(backup)),
  });
  await expect(page.getByRole("status")).toContainText("Kopia odtworzona");
  await page.getByRole("button", { name: "Monitor", exact: true }).click();
  await page.getByRole("button", { name: "Historia", exact: true }).click();
  await expect(page.locator("details")).toHaveCount(10);
  await page.getByLabel("Liczba treningów").selectOption("25");
  await expect(page.locator("details")).toHaveCount(25);
  await page.getByLabel("Liczba treningów").selectOption("0");
  await expect(page.locator("details")).toHaveCount(30);
  await page.getByLabel("Zakres historii").selectOption("0");
  await expect(page.locator("details")).toHaveCount(35);
  await page.getByLabel("Filtr ćwiczenia w historii").selectOption("leg-press");
  await expect(page.locator("details")).toHaveCount(35);
  await page.getByLabel("Zakres historii").selectOption("7");
  await expect(page.locator("details")).toHaveCount(7);
});
