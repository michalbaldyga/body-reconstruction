import { test, expect } from "@playwright/test";
import { navigate } from "./navigation";
import { defaultTemplate, newSession } from "../src/domain";

test("widoczne anulowanie po rozpoczęciu oraz po błędzie zapisu nie wznawia usuniętej sesji", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (
      ...args: Parameters<IDBObjectStore["put"]>
    ) {
      if (this.name === "sessions" && (window as any).rejectSessionWrite)
        throw new DOMException("Test quota", "QuotaExceededError");
      return put.apply(this, args);
    };
  });
  await page.goto("./");
  await page.getByRole("button", { name: "Rozpocznij trening" }).click();
  const cancel = page.getByRole("button", {
    name: "Anuluj trening",
    exact: true,
  });
  await expect(cancel).toBeVisible();
  page.once("dialog", (d) => d.dismiss());
  await cancel.click();
  await expect(page.locator(".training-state")).toBeVisible();
  await page.evaluate(() => {
    (window as any).rejectSessionWrite = true;
  });
  await page
    .getByLabel("Wspięcia na palce seria 1 ciężar", { exact: true })
    .fill("12.5");
  await expect(page.getByRole("alert")).toContainText(
    "Nie udało się zapisać ostatnich zmian",
  );
  page.once("dialog", (d) => d.accept());
  await cancel.click();
  await expect(
    page.getByRole("button", { name: "Rozpocznij trening" }),
  ).toBeEnabled();
  await expect(page.getByRole("status")).toContainText("Trening anulowany");
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Rozpocznij trening" }),
  ).toBeEnabled();
  await navigate(page, "Historia");
  await expect(page.locator("details summary")).toHaveCount(0);
});

test("własne ćwiczenie w planie i sesji, zero kg, pary L/P i kopia v5 na innym urządzeniu", async ({
  page,
  browser,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("./");
  await navigate(page, "Plany");
  await page.getByRole("button", { name: "Nowy plan", exact: true }).click();
  await page.getByLabel("Nazwa planu").fill("Własna maszyna");
  await page
    .getByRole("button", { name: "Dodaj ćwiczenie", exact: true })
    .click();
  await page.getByLabel("Szukaj ćwiczenia").fill("Moje przyciąganie");
  await page
    .getByRole("button", { name: "Dodaj własne ćwiczenie", exact: false })
    .click();
  const own = page.getByRole("region", {
    name: "Nowe własne ćwiczenie",
    exact: true,
  });
  await expect(own.getByLabel("Nazwa ćwiczenia", { exact: true })).toHaveValue(
    "Moje przyciąganie",
  );
  await own.getByLabel("Sprzęt własnego ćwiczenia").fill("Wyciąg");
  await own.getByLabel("Sposób wykonania").selectOption("single");
  await own.getByLabel("Znaczenie ciężaru").selectOption("additional");
  await own.getByLabel("Opis ćwiczenia").fill("Uchwyt ustawiony na 4");
  await own
    .getByRole("button", { name: "Zapisz i wybierz ćwiczenie", exact: true })
    .click();
  const settings = page.getByRole("region", {
    name: "Ustawienia: Moje przyciąganie",
    exact: true,
  });
  await expect(settings).toBeVisible();
  await page.getByRole("button", { name: "Zapisz plan", exact: true }).click();
  await page.getByRole("button", { name: "Trening", exact: true }).click();
  await page
    .getByLabel("Szablon treningu")
    .selectOption({ label: "Własna maszyna" });
  await page.getByRole("button", { name: "Rozpocznij trening" }).click();
  await expect(page.getByRole("checkbox")).toHaveCount(3);
  const weight = page.getByLabel("Moje przyciąganie seria 1 ciężar", {
    exact: true,
  });
  await expect(weight).toHaveValue("");
  await weight.fill("");
  await weight.pressSequentially("17,5", { delay: 60 });
  await expect(weight).toBeFocused();
  await page.getByRole("checkbox").first().check();
  await expect(page.locator(".save-state")).toHaveText(
    "Zapisano na urządzeniu",
  );
  await page.reload();
  await expect(weight).toHaveValue("17.5");
  await expect(
    page.getByRole("region", {
      name: "Ćwiczenie: Moje przyciąganie",
      exact: true,
    }),
  ).toContainText("kg dodatkowe");
  await navigate(page, "Dane");
  const downloading = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Eksportuj pełną kopię JSON" })
    .click();
  const download = await downloading;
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
    await other.getByRole("button", { name: "Trening", exact: true }).click();
    await expect(
      other.getByLabel("Moje przyciąganie seria 1 ciężar", { exact: true }),
    ).toHaveValue("17.5");
    await expect(other.getByRole("checkbox").first()).toBeChecked();
  } finally {
    await context.close();
  }
  expect(errors).toEqual([]);
});

test("edycja, usunięcie i przywrócenie obszaru zachowują dawny pomiar", async ({
  page,
}) => {
  await page.goto("./");
  await navigate(page, "Profil");
  await page
    .getByLabel("Nazwa obszaru", { exact: true })
    .fill("Lewe przedramię");
  await page.getByRole("button", { name: "Dodaj obszar", exact: true }).click();
  await navigate(page, "Dziennik");
  await page.getByLabel("Godzina pomiaru").fill("00:00");
  for (const scale of await page.locator(".pain-scale").all())
    await scale.getByRole("button", { name: /: 2\/10$/ }).click();
  await page
    .getByRole("button", { name: "Lewe przedramię: 6/10", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Zapisz pomiar", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Pomiar zapisany");
  await navigate(page, "Profil");
  await page
    .getByRole("button", {
      name: "Edytuj obszar: Lewe przedramię",
      exact: true,
    })
    .click();
  await page.getByLabel("Nowa nazwa obszaru").fill("Przedramię lewe");
  await page.getByLabel("Nowa część ciała").selectOption("lower");
  await page
    .getByRole("button", { name: "Zapisz obszar", exact: true })
    .click();
  await expect(
    page.getByRole("checkbox", { name: "Przedramię lewe", exact: true }),
  ).toBeChecked();
  page.once("dialog", (d) => d.accept());
  await page
    .getByRole("button", { name: "Usuń obszar: Przedramię lewe", exact: true })
    .click();
  await expect(
    page.getByRole("checkbox", { name: "Przedramię lewe", exact: true }),
  ).toHaveCount(0);
  await page.reload();
  await navigate(page, "Dziennik");
  await expect(
    page.getByRole("group", { name: "Przedramię lewe", exact: true }),
  ).toHaveCount(0);
  await navigate(page, "Historia");
  await expect(page.locator(".history-row")).toContainText(
    "Przedramię lewe: 6",
  );
  await navigate(page, "Porównanie");
  await page
    .getByLabel("Obszar bólu na wykresie")
    .selectOption({ label: "Przedramię lewe · archiwum" });
  await expect(
    page.getByRole("slider", {
      name: "Wspólny wykres ciężaru i bólu",
      exact: true,
    }),
  ).toHaveAttribute("aria-valuetext", /6\/10/);
  await navigate(page, "Profil");
  await page
    .getByRole("button", {
      name: "Przywróć obszar: Przedramię lewe",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("checkbox", { name: "Przedramię lewe", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("checkbox", { name: "Przedramię lewe", exact: true })
    .check();
  await navigate(page, "Dziennik");
  await expect(
    page.getByRole("button", { name: "Przedramię lewe: 6/10", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("niezależny wybór PHT i RDL, prawdziwe daty, dwie skale, zakres i obsługa dotyku", async ({
  page,
}) => {
  const template = defaultTemplate();
  const sessions = [10, 20, 30].map((weight, i) => {
    const s = newSession(
      {},
      `2026-10-${String(20 + i * 2).padStart(2, "0")}T10:00:00Z`,
      template,
    );
    return {
      ...s,
      ended: s.started,
      sets: s.sets.map((row) => ({
        ...row,
        weight: row.exerciseId === "rdl" ? weight : 0,
        done: row.exerciseId === "rdl" && row.index === 0,
      })),
    };
  });
  const logs = [5, 0, 3].map((value, i) => ({
    id: `pain-${i}`,
    date: `2026-10-${21 + i * 2}`,
    at: `2026-10-${21 + i * 2}T07:00:00Z`,
    siteIds: [1],
    values: [value],
    context: "poranek",
    note: "",
  }));
  await page.goto("./");
  await navigate(page, "Dane");
  page.once("dialog", (d) => d.accept());
  await page.locator('input[type="file"]').setInputFiles({
    name: "chart.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        version: 2,
        templates: [template],
        sessions,
        logs,
        exportedAt: new Date().toISOString(),
      }),
    ),
  });
  await expect(page.getByRole("status")).toContainText("Kopia odtworzona");
  await navigate(page, "Porównanie");
  await page.getByLabel("Ćwiczenie na wykresie").selectOption("rdl");
  await page.getByLabel("Obszar bólu na wykresie").selectOption("1");
  const chart = page.getByRole("region", { name: "Ciężar i ból", exact: true }),
    slider = chart.getByRole("slider");
  await expect(chart.locator(".weight-point")).toHaveCount(3);
  await expect(chart.locator(".pain-point")).toHaveCount(3);
  await expect(chart.locator(".weight-point").first()).toHaveAttribute(
    "data-date",
    "2026-10-20",
  );
  await expect(chart.locator(".pain-point").first()).toHaveAttribute(
    "data-date",
    "2026-10-21",
  );
  await slider.focus();
  await slider.press("Home");
  await expect(slider).toHaveAttribute("aria-valuetext", /10 kg.*brak danych/);
  await slider.press("ArrowRight");
  await expect(slider).toHaveAttribute(
    "aria-valuetext",
    /Ciężar: brak danych.*5\/10/,
  );
  await slider.press("ArrowRight");
  await slider.press("ArrowRight");
  await expect(slider).toHaveAttribute("aria-valuetext", /0\/10/);
  const rect = await slider.boundingBox();
  await slider.tap({
    position: { x: rect!.width * 0.9, y: rect!.height * 0.5 },
  });
  await expect(slider).toHaveAttribute("aria-valuenow", "5");
  await chart
    .getByRole("checkbox", { name: "Ciężar · kg", exact: true })
    .uncheck();
  await expect(chart.locator(".weight-point")).toHaveCount(0);
  await chart
    .getByRole("checkbox", { name: "Ciężar · kg", exact: true })
    .check();
  await page.getByLabel("Obszar bólu na wykresie").selectOption("0");
  await expect(chart.locator(".pain-point")).toHaveCount(0);
  await expect(chart.locator(".weight-point")).toHaveCount(3);
  await page.getByLabel("Obszar bólu na wykresie").selectOption("1");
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
    await chart.screenshot({
      path: `test-results/progression-${viewport.width}.png`,
    });
  }
  await page.getByLabel("Zakres historii").selectOption("7");
  await expect(chart.getByRole("slider")).toHaveCount(0);
  await expect(chart).toContainText("Brak danych");
});
