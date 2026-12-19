import { type Page } from "@playwright/test";
export async function navigate(page: Page, view: string) {
  if (["Historia", "Dziennik", "Kalendarz"].includes(view)) {
    await page.getByRole("button", { name: "Monitor", exact: true }).click();
    if (view !== "Historia")
      await page.getByRole("button", { name: view, exact: true }).click();
    if (view === "Historia")
      await page.getByLabel("Zakres historii").selectOption("0");
  } else if (view === "Plany") {
    await page.getByRole("button", { name: "Trening", exact: true }).click();
    await page.getByRole("button", { name: "Plany", exact: true }).click();
  } else
    await page
      .getByRole("button", {
        name: ["Dane", "Profil"].includes(view) ? "Ustawienia" : view,
        exact: true,
      })
      .click();
}

export async function expandTraining(page: Page) {
  await page.locator(".training-view").waitFor({ state: "visible" });
  const button = page.getByRole("button", {
    name: "Rozwiń wszystkie",
    exact: true,
  });
  if (await button.isVisible()) await button.click();
}
