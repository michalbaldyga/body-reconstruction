import { test, expect } from "@playwright/test";

test("profil zachowuje pomiary po odznaczeniu okolicy i uruchamia plan góry", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Dziennik", exact: true }).click();
  await page.getByLabel("Godzina pomiaru").fill("00:00");
  for (const select of await page.locator(".pain-row select").all())
    await select.selectOption("2");
  await page
    .getByRole("combobox", { name: "Czworoboczny", exact: true })
    .selectOption("7");
  await page
    .getByRole("button", { name: "Zapisz pomiar", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Pomiar zapisany");
  await page.getByRole("button", { name: "Profil", exact: true }).click();
  const trapezius = page.getByRole("checkbox", {
    name: "Czworoboczny",
    exact: true,
  });
  await trapezius.uncheck();
  await expect(trapezius).toBeEnabled();
  await page.reload();
  await page.getByRole("button", { name: "Dziennik", exact: true }).click();
  await expect(page.locator(".pain-row select")).toHaveCount(5);
  await page
    .getByRole("combobox", { name: "Achilles", exact: true })
    .selectOption("0");
  page.once("dialog", (d) => d.accept());
  await page
    .getByRole("button", { name: "Zapisz pomiar", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Pomiar zapisany");
  await page.getByRole("button", { name: "Profil", exact: true }).click();
  await trapezius.check();
  await expect(trapezius).toBeEnabled();
  await page.getByRole("button", { name: "Dziennik", exact: true }).click();
  await expect(
    page.getByRole("combobox", { name: "Czworoboczny", exact: true }),
  ).toHaveValue("7");
  await expect(
    page.getByRole("combobox", { name: "Achilles", exact: true }),
  ).toHaveValue("0");
  await page.getByRole("button", { name: "Historia", exact: true }).click();
  await expect(
    page.getByRole("slider", {
      name: "Pomiar bólu: Czworoboczny",
      exact: true,
    }),
  ).toHaveAttribute("aria-valuetext", /7\/10/);
  await page.getByRole("button", { name: "Trening", exact: true }).click();
  page.once("dialog", (d) => d.accept());
  await page.getByLabel("Szablon treningu").selectOption("upper-plan");
  await page
    .getByRole("button", { name: "Zatwierdź dawki i rozpocznij" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Twój trening trwa" }),
  ).toBeVisible();
  await expect(page.getByRole("checkbox")).toHaveCount(14);
  await expect(
    page.getByRole("heading", { name: /Triceps Pushdown/ }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBe(true);
  await page.screenshot({
    path: "test-results/upper-mobile.png",
    fullPage: true,
  });
});
