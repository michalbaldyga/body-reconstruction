import { test, expect } from "@playwright/test";
import { navigate } from "./navigation";

test("szybki start, stabilne pola, częściowy zapis, poprzedni wynik i pełna kopia", async ({
  page,
  browser,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("./");
  await expect(
    page.getByRole("heading", { name: "Twój trening." }),
  ).toBeVisible();
  await expect(page.locator(".training-monitor")).toBeHidden();
  await expect(page.locator(".training-view")).not.toContainText(
    "czas treningu",
  );
  await page.getByRole("button", { name: "Rozpocznij trening" }).click();
  await expect(page.getByRole("progressbar")).toHaveAttribute(
    "aria-valuenow",
    "0",
  );
  const calf = page.getByRole("region", {
    name: "Ćwiczenie: Wspięcia na palce",
    exact: true,
  });
  const rdl = page.getByRole("region", {
    name: "Ćwiczenie: Rumuński martwy ciąg",
    exact: true,
  });
  await expect(calf.locator(".training-table")).toBeVisible();
  await expect(rdl.locator(".training-table")).toBeHidden();
  await calf
    .getByLabel("Wspięcia na palce seria 1 ciężar", { exact: true })
    .fill("12.5");
  await calf
    .getByLabel("Wspięcia na palce seria 1 powtórzenia", { exact: true })
    .fill("8");
  await calf.getByRole("checkbox").first().check();
  await expect(page.getByRole("progressbar")).toHaveAttribute(
    "aria-valuenow",
    "1",
  );
  // Cancellation keeps the active session and the exact entered values.
  page.once("dialog", (d) => d.dismiss());
  await page
    .getByRole("button", { name: "Zakończ trening", exact: true })
    .click();
  await expect(page.locator(".training-state")).toContainText("W trakcie");
  page.once("dialog", (d) => d.accept());
  await page
    .getByRole("button", { name: "Zakończ trening", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Trening zapisany." }),
  ).toBeVisible();
  await expect(page.locator(".summary-stats")).toContainText("1/12");
  await expect(page.locator(".summary-exercise").first()).toContainText(
    "12.5 kg × 8",
  );
  await expect(page.locator(".summary-exercise").nth(1)).toContainText(
    "pominięto",
  );
  await page.screenshot({
    path: "test-results/training-summary-mobile.png",
    fullPage: true,
  });
  // The actual timestamps must survive editing a session finished within a minute.
  await page
    .getByRole("button", { name: "Dodaj notatkę do treningu", exact: false })
    .click();
  await page
    .getByLabel("Notatka treningu", { exact: true })
    .fill("Notatka po treningu");
  await page
    .getByRole("button", { name: "Zapisz trening", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Trening zapisany");
  await navigate(page, "Trening");
  // A new session copies the last recorded dose; skipped exercises stay neutral.
  await page.getByRole("button", { name: "Rozpocznij trening" }).click();
  await expect(
    calf.getByLabel("Wspięcia na palce seria 1 ciężar", { exact: true }),
  ).toHaveValue("12.5");
  await expect(calf.locator(".previous-set").first()).toHaveText("12.5 × 8");
  await expect(calf.locator(".previous-set").nth(1)).toHaveText("—");
  await expect(calf.getByRole("checkbox").first()).not.toBeChecked();
  await page.screenshot({
    path: "test-results/training-active-mobile.png",
    fullPage: true,
  });
  await navigate(page, "Dane");
  const pending = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Eksportuj pełną kopię JSON" })
    .click();
  const download = await pending;
  const context = await browser.newContext();
  try {
    const other = await context.newPage();
    await other.goto("./");
    await navigate(other, "Dane");
    other.once("dialog", (d) => d.accept());
    await other
      .locator('input[type="file"]')
      .setInputFiles((await download.path())!);
    await expect(other.getByRole("status")).toContainText("Kopia odtworzona");
    await navigate(other, "Historia");
    await expect(
      other.locator("details summary").filter({ hasText: "1/12 serii" }),
    ).toHaveCount(1);
    await navigate(other, "Trening");
    await expect(
      other.getByLabel("Wspięcia na palce seria 1 ciężar", { exact: true }),
    ).toHaveValue("12.5");
  } finally {
    await context.close();
  }
  expect(errors).toEqual([]);
});

test("dodawanie, usuwanie i kolejność ćwiczeń oraz par serii przetrwają odświeżenie", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Rozpocznij trening" }).click();
  const calf = page.getByRole("region", {
    name: "Ćwiczenie: Wspięcia na palce",
    exact: true,
  });
  await calf.getByRole("button", { name: "Dodaj serię", exact: false }).click();
  await expect(calf.getByRole("checkbox")).toHaveCount(4);
  await calf
    .getByLabel("Wspięcia na palce seria 2 ciężar", { exact: true })
    .fill("17");
  await calf.locator(".exercise-options > summary").click();
  await calf
    .getByRole("button", {
      name: "Usuń serię 1: Wspięcia na palce",
      exact: true,
    })
    .click();
  await expect(
    calf.getByLabel("Wspięcia na palce seria 1 ciężar", { exact: true }),
  ).toHaveValue("17");
  await calf
    .getByRole("button", {
      name: "Przesuń w dół: Wspięcia na palce",
      exact: true,
    })
    .click();
  await expect(page.locator(".exercise-card h2").first()).toHaveText(
    "Rumuński martwy ciąg",
  );
  await page
    .getByRole("button", { name: "Dodaj ćwiczenie", exact: true })
    .click();
  await page.getByLabel("Szukaj ćwiczenia").fill("leg press");
  await page.getByRole("button", { name: /^Leg press na maszynie/ }).click();
  const press = page.getByRole("region", {
    name: "Ćwiczenie: Leg press na maszynie",
    exact: true,
  });
  await press.locator(".exercise-toggle").click();
  await expect(press.getByRole("checkbox")).toHaveCount(3);
  await expect(
    press.getByLabel("Leg press na maszynie seria 1 ciężar", { exact: true }),
  ).toHaveValue("");
  await press.locator(".exercise-options > summary").click();
  page.once("dialog", (d) => d.accept());
  await press
    .getByRole("button", { name: "Usuń: Leg press na maszynie", exact: true })
    .click();
  await expect(press).toHaveCount(0);
  await expect(page.locator(".save-state")).toHaveText(
    "Zapisano na urządzeniu",
  );
  await page.reload();
  await expect(page.locator(".exercise-card h2").first()).toHaveText(
    "Rumuński martwy ciąg",
  );
  await calf.locator(".exercise-toggle").click();
  await expect(
    calf.getByLabel("Wspięcia na palce seria 1 ciężar", { exact: true }),
  ).toHaveValue("17");
  await expect(calf.getByRole("checkbox")).toHaveCount(3);
  await expect(page.getByRole("progressbar")).toHaveAttribute(
    "aria-valuemax",
    "12",
  );
});

test("błąd pamięci nie odbiera fokusu ani nie kasuje zmian; ponowienie zapisu odzyskuje dane", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (
      ...args: Parameters<IDBObjectStore["put"]>
    ) {
      if (this.name === "sessions" && (window as any).failTrainingWrites)
        throw new DOMException("Test quota", "QuotaExceededError");
      return put.apply(this, args);
    };
  });
  await page.goto("./");
  await page.getByRole("button", { name: "Rozpocznij trening" }).click();
  await page.evaluate(() => {
    (window as any).failTrainingWrites = true;
  });
  const field = page.getByLabel("Wspięcia na palce seria 1 ciężar", {
    exact: true,
  });
  await field.fill("19.5");
  await expect(page.getByRole("alert")).toContainText(
    "Nie udało się zapisać ostatnich zmian",
  );
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("19.5");
  await expect(
    page.getByRole("button", { name: "Zakończ trening", exact: true }),
  ).toBeDisabled();
  await page.evaluate(() => {
    (window as any).failTrainingWrites = false;
  });
  await page.getByRole("button", { name: "Ponów zapis", exact: true }).click();
  await expect(page.locator(".save-state")).toHaveText(
    "Zapisano na urządzeniu",
  );
  await page.reload();
  await expect(field).toHaveValue("19.5");
});

test("własny trening i układ na małym telefonie oraz komputerze bez czasu i timera przerw", async ({
  page,
}) => {
  await page.goto("./");
  await page
    .getByRole("button", { name: "Pusty trening", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Rozpocznij trening" }),
  ).toBeDisabled();
  // The preparation editor is collapsed, so only one picker is available.
  await page.locator(".training-start > .exercise-picker > button").click();
  await page.getByLabel("Szukaj ćwiczenia").fill("biceps curl");
  await page.getByRole("button", { name: /^Biceps Curl/ }).click();
  for (const viewport of [
    { width: 320, height: 740 },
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
      path: `test-results/training-start-${viewport.width}.png`,
      fullPage: true,
    });
  }
  await page.getByRole("button", { name: "Rozpocznij trening" }).click();
  await expect(page.locator(".training-view h1")).toHaveText("Własny trening");
  await expect(page.locator(".training-view")).not.toContainText(
    /czas treningu|Przerwa|\d+:\d+/,
  );
  await page.getByRole("checkbox").first().check();
  page.once("dialog", (d) => d.accept());
  await page
    .getByRole("button", { name: "Zakończ trening", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Trening zapisany." }),
  ).toBeVisible();
});
