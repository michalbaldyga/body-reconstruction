import { navigate, expandTraining } from "./navigation";
import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

for (const version of [1, 2, 3]) {
  test(`import rzeczywistego formatu v${version}: historia, aktywny trening, brak dopisanych ocen, eksport v6`, async ({
    page,
  }) => {
    const fixture = resolve(`e2e/fixtures/backup-v${version}.json`);
    const old = JSON.parse(await readFile(fixture, "utf8"));
    await page.goto("./");
    await navigate(page, "Dane");
    page.once("dialog", (d) => d.accept());
    await page.locator("input[type=file]").setInputFiles(fixture);
    await expect(page.getByRole("status")).toContainText("Kopia odtworzona");
    await page.reload();
    await navigate(page, "Ból");
    await expect(
      page.getByRole("slider", { name: "Pomiar bólu: Achilles", exact: true }),
    ).toHaveAttribute("aria-valuetext", /1\/10/);
    await expect(
      page.getByRole("slider", { name: "Pomiar bólu: PHT", exact: true }),
    ).toHaveAttribute("aria-valuetext", /4\/10/);
    await expect(
      page.getByRole("slider", {
        name: "Pomiar bólu: Czworogłowy",
        exact: true,
      }),
    ).toHaveAttribute("aria-valuetext", /8\/10/);
    await expect(
      page.getByRole("region", { name: "Wykres: Czworoboczny", exact: true }),
    ).toHaveCount(0);
    await navigate(page, "Historia");
    await expect(
      page.getByText("Notatka pomiaru", { exact: false }),
    ).toBeVisible();
    await expect(
      page.locator("details summary").filter({ hasText: "Ukończony" }),
    ).toHaveCount(1);
    await expect(
      page.locator("details summary").filter({ hasText: "W trakcie" }),
    ).toHaveCount(1);
    await page.getByRole("button", { name: "Trening", exact: true }).click();
    await expandTraining(page);
    await expect(page.locator(".training-state")).toBeVisible();
    if (version === 1) {
      // Stary zapis ma wykonaną wyłącznie lewą stronę pierwszej serii.
      await expect(page.getByRole("checkbox").first()).not.toBeChecked();
      await expect(
        page.getByText("Stary zapis ma różne wartości dla stron", {
          exact: false,
        }),
      ).toBeVisible();
    } else {
      await expect(page.getByRole("checkbox").first()).toBeChecked();
    }
    if (version >= 2) {
      await expect(
        page.getByRole("heading", {
          name: "Leg press na maszynie",
          exact: true,
        }),
      ).toBeVisible();
      await expect(
        page.getByLabel("Notatka do ćwiczenia: Leg press na maszynie", {
          exact: true,
        }),
      ).toHaveValue("Ustawienie 3");
    }
    await navigate(page, "Dane");
    const downloading = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Eksportuj pełną kopię JSON" })
      .click();
    const exported = JSON.parse(
      await readFile((await (await downloading).path())!, "utf8"),
    );
    expect(exported.version).toBe(6);
    expect(exported.logs).toEqual(old.logs);
    expect(exported.sessions).toEqual(old.sessions);
    if (version >= 2) expect(exported.templates).toEqual(old.templates);
    expect(exported.profile.monitoredSites).toEqual(
      old.profile?.monitoredSites ?? [0, 1, 2, 3, 4, 5],
    );
  });
}
