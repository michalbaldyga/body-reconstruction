import { navigate, expandTraining } from "./navigation";
import { test, expect } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";

test("aktualizacja w otwartej aplikacji zachowuje zapisany trening i działa ponownie offline", async ({
  page,
  context,
}) => {
  const htmlPath = "dist/index.html",
    workerPath = "dist/sw.js";
  const html = readFileSync(htmlPath, "utf8"),
    worker = readFileSync(workerPath, "utf8");
  try {
    await page.goto("./");
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect
      .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
      .toBe(true);
    await page.getByRole("button", { name: "Trening", exact: true }).click();
    await expandTraining(page);
    await page.getByRole("button", { name: "Rozpocznij trening" }).click();
    await expect(page.locator(".training-state")).toBeVisible();
    await expandTraining(page);
    const first = page.getByRole("checkbox").first();
    await first.check();
    await expect(first).toBeEnabled();
    await navigate(page, "Dane");
    await context.setOffline(true);
    await page
      .getByRole("button", { name: "Odśwież aplikację", exact: true })
      .click();
    await expect(page.getByRole("alert")).toContainText("Brak połączenia");
    await context.setOffline(false);
    const marker = "Aktualizacja testowa " + Date.now();
    writeFileSync(
      htmlPath,
      html.replace(
        "<title>Body Reconstruction</title>",
        `<title>${marker}</title>`,
      ),
    );
    writeFileSync(
      workerPath,
      worker.replace(
        /const CACHE=PREFIX\+[^;]+;/,
        `const CACHE=PREFIX+${JSON.stringify(marker)};`,
      ),
    );
    await page
      .getByRole("button", { name: "Odśwież aplikację", exact: true })
      .click();
    await expect(page).toHaveTitle(marker);
    await page.getByRole("button", { name: "Trening", exact: true }).click();
    await expandTraining(page);
    await expect(first).toBeChecked();
    await expect(page.getByRole("checkbox")).toHaveCount(12);
    await navigate(page, "Plany");
    await expect(
      page.getByRole("heading", { name: "Plan początkowy", exact: true }),
    ).toBeVisible();
    await page.evaluate(() => navigator.serviceWorker.ready);
    await context.setOffline(true);
    await page.reload();
    await expect(page).toHaveTitle(marker);
    await page.getByRole("button", { name: "Trening", exact: true }).click();
    await expandTraining(page);
    await expect(first).toBeChecked();
  } finally {
    writeFileSync(htmlPath, html);
    writeFileSync(workerPath, worker);
  }
});

test("przycisk jest zawsze w Danych i nie występuje w innych zakładkach", async ({
  page,
}) => {
  await page.goto("./");
  const button = page.getByRole("button", {
    name: "Odśwież aplikację",
    exact: true,
  });
  await expect(button).toHaveCount(0);
  await navigate(page, "Dane");
  await expect(button).toBeVisible();
  await expect(button).toBeEnabled();
  await expect(page.locator("main section.panel").last()).toContainText(
    "Aktualizacja aplikacji",
  );
  await page.getByRole("button", { name: "Trening", exact: true }).click();
  await expandTraining(page);
  await expect(button).toHaveCount(0);
  await navigate(page, "Plany");
  await expect(button).toHaveCount(0);
  await navigate(page, "Dane");
  await expect(button).toBeVisible();
});

test("brak nowej wersji daje widoczne potwierdzenie bez przeładowania", async ({
  page,
}) => {
  await page.goto("./");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await navigate(page, "Dane");
  await page
    .getByRole("button", { name: "Odśwież aplikację", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "Brak nowych aktualizacji",
  );
  await expect(
    page.getByRole("button", { name: "Odśwież aplikację", exact: true }),
  ).toBeEnabled();
  await expect(
    page.getByText("Wersja aplikacji:", { exact: false }),
  ).toBeVisible();
});

test("zawieszone sprawdzanie kończy się komunikatem i pozwala ponowić próbę", async ({
  page,
}) => {
  await page.goto("./");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await navigate(page, "Dane");
  await page.evaluate(() => {
    ServiceWorkerRegistration.prototype.update = () => new Promise(() => {});
  });
  await page.clock.install();
  await page
    .getByRole("button", { name: "Odśwież aplikację", exact: true })
    .click();
  await page.clock.fastForward(20001);
  await expect(page.getByRole("alert")).toContainText(
    "Sprawdzanie aktualizacji trwa zbyt długo",
  );
  await expect(
    page.getByRole("button", { name: "Odśwież aplikację", exact: true }),
  ).toBeEnabled();
});
