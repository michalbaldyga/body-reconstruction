import { type Page } from "@playwright/test";
export async function navigate(page: Page, view: string) {
  if (
    ["Porównanie", "Ból", "Historia", "Dziennik", "Kalendarz"].includes(view)
  ) {
    await page.getByRole("button", { name: "Monitor", exact: true }).click();
    if (view !== "Porównanie")
      await page.getByRole("button", { name: view, exact: true }).click();
    if (["Porównanie", "Ból", "Historia"].includes(view))
      await page.getByLabel("Zakres historii").selectOption("0");
  } else if (view === "Plany") {
    await page.getByRole("button", { name: "Trening", exact: true }).click();
    await page.getByRole("button", { name: "Plany", exact: true }).click();
  } else if (["Dane", "Profil", "Obszary", "Ćwiczenia"].includes(view)) {
    await page.getByRole("button", { name: "Ustawienia", exact: true }).click();
    await page
      .getByRole("button", {
        name: view === "Profil" ? "Obszary" : view,
        exact: true,
      })
      .click();
  } else await page.getByRole("button", { name: view, exact: true }).click();
}

export async function expandTraining(page: Page) {
  await page.locator(".training-view").waitFor({ state: "visible" });
  const button = page.getByRole("button", {
    name: "Rozwiń wszystkie",
    exact: true,
  });
  if (await button.isVisible()) await button.click();
}
