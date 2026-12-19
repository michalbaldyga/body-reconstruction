import { test, expect } from "@playwright/test";

for (const touch of [false, true]) {
  test.describe(touch ? "telefon" : "komputer", () => {
    test.use({ hasTouch: touch, isMobile: touch });
    test("klawiatura zachowuje fokus po każdej cyfrze i przecinku, zapis przetrwa odświeżenie", async ({
      page,
    }) => {
      await page.goto("./");
      await page.getByRole("button", { name: "Rozpocznij trening" }).click();
      const weight = page.getByLabel("Wspięcia na palce seria 1 ciężar", {
        exact: true,
      });
      if (touch) await weight.tap();
      else await weight.click();
      await weight.fill("");
      await weight.evaluate((el) => {
        (window as any).originalField = el;
        (window as any).fieldBlurs = 0;
        el.addEventListener("blur", () => {
          (window as any).fieldBlurs++;
        });
      });
      for (const [key, value] of [
        ["1", "1"],
        ["2", "12"],
        [",", "12,"],
        ["5", "12,5"],
      ]) {
        await page.keyboard.type(key, { delay: 100 });
        await expect(weight).toHaveValue(value);
        await expect(weight).toBeFocused();
        await expect(weight).toBeEnabled();
        expect(
          await weight.evaluate((el) => el === (window as any).originalField),
        ).toBe(true);
      }
      expect(await page.evaluate(() => (window as any).fieldBlurs)).toBe(0);
      await weight.press("ArrowUp");
      await expect(weight).toHaveValue("13");
      await expect(weight).toBeFocused();
      await weight.press("ArrowDown");
      await expect(weight).toHaveValue("12.5");
      const reps = page.getByLabel("Wspięcia na palce seria 1 powtórzenia", {
        exact: true,
      });
      await reps.fill("");
      for (const digit of ["1", "2"]) {
        await page.keyboard.type(digit, { delay: 100 });
        await expect(reps).toBeFocused();
      }
      await expect(reps).toHaveValue("12");
      await expect(page.locator(".save-state")).toHaveText(
        "Zapisano na urządzeniu",
      );
      await page.reload();
      await expect(weight).toHaveValue("12.5");
      await expect(reps).toHaveValue("12");
      await weight.fill("");
      await expect(weight).toBeFocused();
      await expect(page.locator(".save-state")).toHaveText(
        "Zapisano na urządzeniu",
      );
      await page.reload();
      await expect(weight).toHaveValue("");
    });
    test("przygotowanie planu zachowuje wpisane cyfry i dziesiętny ciężar", async ({
      page,
    }) => {
      await page.goto("./");
      await page.locator(".preparation-options > summary").click();
      const weight = page.getByLabel("Ciężar dodatkowy (kg)");
      await weight.fill("");
      await weight.pressSequentially("12.5", { delay: 60 });
      await expect(weight).toHaveValue("12.5");
      await expect(weight).toBeFocused();
      await page.getByRole("button", { name: "Rozpocznij trening" }).click();
      await expect(
        page.getByLabel("Wspięcia na palce seria 1 ciężar", { exact: true }),
      ).toHaveValue("12.5");
    });
  });
}
