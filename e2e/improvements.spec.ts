import { upperTemplate } from "../src/domain";
import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { navigate, expandTraining } from "./navigation";
async function backup(page: Page) {
  await navigate(page, "Dane");
  const downloading = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Eksportuj pełną kopię JSON" })
    .click();
  return JSON.parse(
    await readFile((await (await downloading).path())!, "utf8"),
  );
}

test("kopiowanie pomija wykonane serie i zachowuje fokus podczas wpisywania oraz Dalej", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Rozpocznij trening" }).click();
  await expandTraining(page);
  const exercise = page.getByRole("region", {
    name: "Ćwiczenie: Wspięcia na palce",
    exact: true,
  });
  const weight = (n: number) =>
    exercise.getByLabel(`Wspięcia na palce seria ${n} ciężar`, { exact: true });
  const reps = exercise.getByLabel("Wspięcia na palce seria 1 powtórzenia", {
    exact: true,
  });
  await weight(2).fill("70");
  await exercise
    .getByLabel("Wspięcia na palce seria 2 wykonana", { exact: true })
    .check();
  await weight(1).fill("");
  await weight(1).pressSequentially("12,5", { delay: 100 });
  await expect(weight(1)).toBeFocused();
  await expect(weight(1)).toHaveValue("12,5");
  await expect(weight(1)).toHaveAttribute("enterkeyhint", "next");
  await weight(1).press("Enter");
  await expect(reps).toBeFocused();
  await reps.fill("9");
  await exercise
    .getByRole("button", { name: "Zastosuj serię 1 do kolejnych" })
    .click();
  await expect(weight(2)).toHaveValue("70");
  await expect(weight(3)).toHaveValue("12.5");
  await expect(
    exercise.getByLabel("Wspięcia na palce seria 3 powtórzenia", {
      exact: true,
    }),
  ).toHaveValue("9");
  await expect(
    exercise.getByLabel("Wspięcia na palce seria 3 wykonana", { exact: true }),
  ).not.toBeChecked();
  await page.reload();
  await expandTraining(page);
  await expect(weight(3)).toHaveValue("12.5");
});

test("Dziennik zapisuje tylko ocenione obszary i odróżnia zero od pominięcia", async ({
  page,
}) => {
  await page.goto("./");
  await navigate(page, "Dziennik");
  await page.getByLabel("Godzina pomiaru").fill("00:00");
  await page.getByRole("button", { name: "PHT: 0/10", exact: true }).click();
  await page
    .getByRole("button", { name: "Zapisz pomiar", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Pomiar zapisany");
  const first = await backup(page);
  expect(first.logs[0].siteIds).toEqual([1]);
  expect(first.logs[0].values).toEqual([0]);
  await navigate(page, "Ból");
  await expect(page.getByRole("region", { name: /^Wykres:/ })).toHaveCount(1);
  await expect(
    page.getByRole("slider", { name: "Pomiar bólu: PHT", exact: true }),
  ).toHaveAttribute("aria-valuetext", /0\/10/);
  await navigate(page, "Dziennik");
  await expect(
    page.getByRole("button", { name: "PHT: 0/10", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page
    .getByRole("button", { name: "Usuń ocenę: PHT", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Achilles: 4/10", exact: true })
    .click();
  page.once("dialog", (d) => d.accept());
  await page
    .getByRole("button", { name: "Zapisz pomiar", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Pomiar zapisany");
  const changed = await backup(page);
  expect(changed.logs).toHaveLength(1);
  expect(changed.logs[0].siteIds).toEqual([0]);
  expect(changed.logs[0].values).toEqual([4]);
  await navigate(page, "Dziennik");
  for (const width of [360, 390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/diary-new-mobile.png",
    fullPage: true,
  });
});

test("wybór planu, zakresu, obszaru i ćwiczenia wraca po otwarciu aplikacji", async ({
  page,
}) => {
  await page.goto("./");
  await navigate(page, "Dane");
  page.once("dialog", (d) => d.accept());
  const imported = JSON.parse(
    await readFile("e2e/fixtures/backup-v3.json", "utf8"),
  );
  imported.templates.push(upperTemplate());
  await page.locator("input[type=file]").setInputFiles({
    name: "plans.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(imported)),
  });
  await expect(page.getByRole("status")).toContainText("Kopia odtworzona");
  await navigate(page, "Trening");
  // Imported fixture contains an active session: cancel it before choosing the next plan.
  await page.locator(".session-menu > summary").click();
  page.once("dialog", (d) => d.accept());
  await page
    .getByRole("button", { name: "Anuluj trening", exact: true })
    .click();
  await page.getByLabel("Szablon treningu").selectOption("upper-plan");
  await navigate(page, "Historia");
  await page.getByLabel("Filtr ćwiczenia w historii").selectOption("leg-press");
  await page.getByRole("button", { name: "Porównanie", exact: true }).click();
  await page.getByLabel("Ćwiczenie na wykresie").selectOption("leg-press");
  await page.getByLabel("Obszar bólu na wykresie").selectOption("4");
  await page.getByLabel("Zakres historii").selectOption("7");
  await page.reload();
  await expect(page.getByLabel("Szablon treningu")).toHaveValue("upper-plan");
  await page.getByRole("button", { name: "Monitor", exact: true }).click();
  await expect(page.getByLabel("Ćwiczenie na wykresie")).toHaveValue(
    "leg-press",
  );
  await expect(page.getByLabel("Obszar bólu na wykresie")).toHaveValue("4");
  await expect(page.getByLabel("Zakres historii")).toHaveValue("7");
  await expect(page.locator(".history-row")).toHaveCount(0);
  await expect(page.getByRole("region", { name: /^Wykres:/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Historia", exact: true }).click();
  await expect(page.getByLabel("Filtr ćwiczenia w historii")).toHaveValue(
    "leg-press",
  );
});

test("konfiguracje HSR można zapisać, wczytać, zmienić i przenieść kopią", async ({
  page,
}) => {
  await page.goto("./");
  await navigate(page, "Zegar HSR");
  await page.getByLabel("Ruch 1", { exact: true }).fill("4");
  await page.getByLabel("Dźwięk", { exact: true }).selectOption("silent");
  await page.locator(".timer-presets summary").click();
  await page.getByLabel("Nazwa konfiguracji HSR").fill("RDL");
  await page
    .getByRole("button", { name: "Zapisz jako nową", exact: true })
    .click();
  await expect(page.getByRole("status")).toHaveText("Konfiguracja zapisana.");
  await page.getByLabel("Ruch 1", { exact: true }).fill("2");
  await page.getByLabel("Tryb ćwiczenia").selectOption("one");
  await page.getByLabel("Przerwa na zmianę strony").fill("20");
  await page.getByLabel("Nazwa konfiguracji HSR").fill("Wspięcia");
  await page
    .getByRole("button", { name: "Zapisz jako nową", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Wspięcia", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "RDL", exact: true }).click();
  await expect(page.getByLabel("Ruch 1", { exact: true })).toHaveValue("4");
  await expect(page.getByLabel("Tryb ćwiczenia")).toHaveValue("both");
  await page.getByLabel("Ruch 1", { exact: true }).fill("5");
  await page
    .getByRole("button", { name: "Zaktualizuj konfigurację", exact: true })
    .click();
  await expect(page.getByRole("status")).toHaveText("Konfiguracja zapisana.");
  await page.reload();
  await navigate(page, "Zegar HSR");
  await page.getByRole("button", { name: "RDL", exact: true }).click();
  await expect(page.getByLabel("Ruch 1", { exact: true })).toHaveValue("5");
  await page.getByRole("button", { name: "Wspięcia", exact: true }).click();
  await expect(page.getByLabel("Przerwa na zmianę strony")).toHaveValue("20");
  const data = await backup(page);
  expect(data.timerPresets).toHaveLength(2);
  page.once("dialog", (d) => d.accept());
  await page.locator("input[type=file]").setInputFiles({
    name: "saved.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(data)),
  });
  await expect(page.getByRole("status")).toContainText("Kopia odtworzona");
  await navigate(page, "Zegar HSR");
  await expect(
    page.getByRole("button", { name: "RDL", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "RDL", exact: true }).click();
  await page.locator(".timer-presets summary").click();
  page.once("dialog", (d) => d.accept());
  await page
    .getByRole("button", { name: "Usuń konfigurację", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "RDL", exact: true }),
  ).toHaveCount(0);
  await page.screenshot({
    path: "test-results/hsr-presets-mobile.png",
    fullPage: true,
  });
});

test("ustawienia ćwiczeń: tworzenie, edycja, archiwizacja i przywracanie", async ({
  page,
}) => {
  await page.goto("./");
  await navigate(page, "Ćwiczenia");
  await page
    .getByRole("button", { name: "Utwórz własne ćwiczenie", exact: true })
    .click();
  await page
    .getByLabel("Nazwa ćwiczenia", { exact: true })
    .fill("Moje odwodzenie");
  await page
    .getByRole("button", { name: "Zapisz ćwiczenie", exact: true })
    .click();
  await page
    .getByRole("button", {
      name: "Edytuj ćwiczenie: Moje odwodzenie",
      exact: true,
    })
    .click();
  await page
    .getByLabel("Nazwa ćwiczenia", { exact: true })
    .fill("Moje odwodzenie z gumą");
  await page.getByLabel("Sprzęt własnego ćwiczenia").fill("Guma");
  await page
    .getByRole("button", { name: "Zapisz zmiany ćwiczenia", exact: true })
    .click();
  await page
    .getByRole("button", {
      name: "Archiwizuj ćwiczenie: Moje odwodzenie z gumą",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("button", {
      name: "Edytuj ćwiczenie: Moje odwodzenie z gumą",
      exact: true,
    }),
  ).toHaveCount(0);
  await navigate(page, "Trening");
  await page.getByRole("button", { name: "Rozpocznij trening" }).click();
  await page
    .getByRole("button", { name: "Dodaj ćwiczenie", exact: true })
    .click();
  await page.getByLabel("Szukaj ćwiczenia").fill("Moje odwodzenie z gumą");
  await expect(page.locator(".exercise-results button")).toHaveCount(0);
  await navigate(page, "Ćwiczenia");
  await page
    .getByRole("button", { name: "Pokaż archiwum", exact: true })
    .click();
  await page
    .getByRole("button", {
      name: "Przywróć ćwiczenie: Moje odwodzenie z gumą",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", { name: "Pokaż aktywne", exact: true })
    .click();
  await expect(
    page.getByRole("button", {
      name: "Edytuj ćwiczenie: Moje odwodzenie z gumą",
      exact: true,
    }),
  ).toBeVisible();
  await navigate(page, "Trening");
  await page
    .getByRole("button", { name: "Dodaj ćwiczenie", exact: true })
    .click();
  await page.getByLabel("Szukaj ćwiczenia").fill("Moje odwodzenie z gumą");
  await page.getByRole("button", { name: /^Moje odwodzenie z gumą/ }).click();
  await expect(
    page.getByRole("heading", { name: "Moje odwodzenie z gumą", exact: true }),
  ).toBeVisible();
  await navigate(page, "Ćwiczenia");
  for (const width of [360, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/exercises-settings-mobile.png",
    fullPage: true,
  });
});

test("uszkodzone lub nieistniejące preferencje nie blokują domyślnych widoków", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("rehab-preference-last-plan", "{broken");
    localStorage.setItem("rehab-preference-history-range", "500");
    localStorage.setItem("rehab-preference-chart-area", "99999");
    localStorage.setItem(
      "rehab-preference-chart-exercise",
      JSON.stringify("removed-exercise"),
    );
    localStorage.setItem(
      "rehab-preference-history-exercise",
      JSON.stringify("removed-exercise"),
    );
  });
  await page.goto("./");
  await expect(page.getByLabel("Szablon treningu")).toHaveValue(
    "original-plan",
  );
  await page.getByRole("button", { name: "Monitor", exact: true }).click();
  await expect(page.getByLabel("Zakres historii")).toHaveValue("30");
  await expect(page.getByLabel("Ćwiczenie na wykresie")).toHaveValue("rdl");
  await expect(page.getByLabel("Obszar bólu na wykresie")).toHaveValue("0");
  await page.getByRole("button", { name: "Historia", exact: true }).click();
  await expect(page.getByLabel("Filtr ćwiczenia w historii")).toHaveValue("");
  await expect(page.getByRole("alert")).toHaveCount(0);
});
