import { navigate, expandTraining } from "./navigation";
import { test, expect } from "@playwright/test";

test("profil zachowuje pomiary po odznaczeniu okolicy i uruchamia plan góry", async ({
  page,
}) => {
  await page.goto("./");
  await navigate(page, "Dziennik");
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
  await navigate(page, "Profil");
  const trapezius = page.getByRole("checkbox", {
    name: "Czworoboczny",
    exact: true,
  });
  await trapezius.uncheck();
  await expect(trapezius).toBeEnabled();
  await page.reload();
  await navigate(page, "Dziennik");
  await expect(page.locator(".pain-row select")).toHaveCount(5);
  await page
    .getByRole("combobox", { name: "Achilles", exact: true })
    .selectOption("0");
  page.once("dialog", (d) => d.accept());
  await page
    .getByRole("button", { name: "Zapisz pomiar", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Pomiar zapisany");
  await navigate(page, "Profil");
  await trapezius.check();
  await expect(trapezius).toBeEnabled();
  await navigate(page, "Dziennik");
  await expect(
    page.getByRole("combobox", { name: "Czworoboczny", exact: true }),
  ).toHaveValue("7");
  await expect(
    page.getByRole("combobox", { name: "Achilles", exact: true }),
  ).toHaveValue("0");
  await navigate(page, "Historia");
  await expect(
    page.getByRole("slider", {
      name: "Pomiar bólu: Czworoboczny",
      exact: true,
    }),
  ).toHaveAttribute("aria-valuetext", /7\/10/);
  await page.getByRole("button", { name: "Trening", exact: true }).click();
  await expandTraining(page);
  await page.getByLabel("Szablon treningu").selectOption("upper-plan");
  await page.getByRole("button", { name: "Rozpocznij trening" }).click();
  await expect(page.locator(".training-state")).toBeVisible();
  await expandTraining(page);
  await expect(page.locator(".training-state")).toBeVisible();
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
