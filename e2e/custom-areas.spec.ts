import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

test("zwarty profil, własne obszary, pomiary i filtr góra/dół", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Profil", exact: true }).click();
  const row = page.locator(".monitor-option").filter({ hasText: "Achilles" });
  const label = await row.locator("span").boundingBox();
  const checkbox = await row.getByRole("checkbox").boundingBox();
  expect(checkbox!.x).toBeGreaterThan(label!.x + label!.width);
  expect(
    Math.abs(checkbox!.y + checkbox!.height / 2 - label!.y - label!.height / 2),
  ).toBeLessThan(8);
  expect((await row.boundingBox())!.height).toBeLessThan(65);
  await expect(
    page.getByRole("checkbox", { name: "Piersiowy", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Nazwa obszaru").fill("Lewe przedramię");
  await page.getByRole("button", { name: "Dodaj obszar", exact: true }).click();
  await expect(
    page.getByRole("checkbox", { name: "Lewe przedramię", exact: true }),
  ).toBeChecked();
  await page.getByLabel("Nazwa obszaru").fill("Pasmo biodrowo-piszczelowe");
  await page.getByLabel("Część ciała", { exact: true }).selectOption("lower");
  await page.getByRole("button", { name: "Dodaj obszar", exact: true }).click();
  await expect(
    page.getByRole("checkbox", {
      name: "Pasmo biodrowo-piszczelowe",
      exact: true,
    }),
  ).toBeChecked();
  await page.getByLabel("Nazwa obszaru").fill(" lewe przedramię ");
  await page.getByRole("button", { name: "Dodaj obszar", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("już istnieje");
  await page.getByLabel("Nazwa obszaru").fill("");
  await page.screenshot({
    path: "test-results/profile-compact-mobile.png",
    fullPage: true,
  });
  await page.reload();
  await page.getByRole("button", { name: "Dziennik", exact: true }).click();
  await page.getByLabel("Godzina pomiaru").fill("00:00");
  for (const select of await page.locator(".pain-row select").all())
    await select.selectOption("2");
  await page
    .getByRole("combobox", { name: "Lewe przedramię", exact: true })
    .selectOption("6");
  await page
    .getByRole("button", { name: "Zapisz pomiar", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Pomiar zapisany");
  await page.getByRole("button", { name: "Historia", exact: true }).click();
  await expect(
    page.getByRole("slider", {
      name: "Pomiar bólu: Lewe przedramię",
      exact: true,
    }),
  ).toHaveAttribute("aria-valuetext", /6\/10/);
  // Ukończony trening zapewnia pełny monitor trzech dni, bez zmieniania istniejących pomiarów.
  await page.getByRole("button", { name: "Dane", exact: true }).click();
  const downloading = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Eksportuj pełną kopię JSON" })
    .click();
  const data = JSON.parse(
    await readFile((await (await downloading).path())!, "utf8"),
  );
  expect(data.version).toBe(4);
  expect(data.profile.customSites).toHaveLength(2);
  const legacy = JSON.parse(
    await readFile(resolve("e2e/fixtures/backup-v2.json"), "utf8"),
  );
  const session = legacy.sessions.find((s: { ended?: string }) => s.ended);
  const at = new Date(data.logs[0].at);
  session.started = new Date(at.getTime() + 60000).toISOString();
  session.ended = new Date(at.getTime() + 120000).toISOString();
  data.sessions = [session];
  page.once("dialog", (d) => d.accept());
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "custom.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(data)),
    });
  await expect(page.getByRole("status")).toContainText("Kopia odtworzona");
  await page.getByRole("button", { name: "Trening", exact: true }).click();
  const monitor = page.getByRole("region", {
    name: "Monitor bólu po ostatnim treningu",
  });
  await expect(
    monitor.locator("dt").filter({ hasText: "Pasmo biodrowo-piszczelowe" }),
  ).toHaveCount(1);
  await expect(
    monitor.locator("dt").filter({ hasText: "Lewe przedramię" }),
  ).toHaveCount(0);
  await page.getByLabel("Sprawdzana część ciała").selectOption("upper");
  await expect(
    monitor.locator("dt").filter({ hasText: "Achilles" }),
  ).toHaveCount(0);
  await expect(
    monitor.locator("dt").filter({ hasText: "Pasmo biodrowo-piszczelowe" }),
  ).toHaveCount(0);
  await expect(
    monitor.locator("dt").filter({ hasText: "Lewe przedramię" }),
  ).toHaveCount(1);
  await expect(monitor.locator("dd").filter({ hasText: "6 / 10" })).toHaveCount(
    1,
  );
  await page.screenshot({
    path: "test-results/monitor-upper-mobile.png",
    fullPage: true,
  });
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBe(true);
});
