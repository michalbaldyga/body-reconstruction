import { expandTraining } from "./navigation";
import { test, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { resolve, extname } from "node:path";

test("aktualizacja omija świeży cache HTTP i zachowuje dane", async ({
  page,
}) => {
  const base = process.env.VITE_BASE_PATH || "/";
  const html = readFileSync("dist/index.html", "utf8");
  const worker = readFileSync("dist/sw.js", "utf8");
  let published = false;
  const server = createServer((req, res) => {
    const path = new URL(req.url!, "http://localhost").pathname;
    if (!path.startsWith(base)) {
      res.writeHead(404).end();
      return;
    }
    const relative = path.slice(base.length) || "index.html";
    const file = resolve("dist", relative);
    if (!file.startsWith(resolve("dist") + "/")) {
      res.writeHead(404).end();
      return;
    }
    try {
      let body: string | Buffer = readFileSync(file);
      if (relative === "index.html")
        body = html.replace(
          "<title>Body Reconstruction</title>",
          `<title>${published ? "Nowa wersja" : "Stara wersja"}</title>`,
        );
      if (relative === "sw.js")
        body = worker.replace(
          /const CACHE=PREFIX\+[^;]+;/,
          `const CACHE=PREFIX+${JSON.stringify(published ? "new-release" : "old-release")};`,
        );
      const types: Record<string, string> = {
        ".html": "text/html",
        ".js": "text/javascript",
        ".css": "text/css",
        ".svg": "image/svg+xml",
        ".webmanifest": "application/manifest+json",
      };
      res.writeHead(200, {
        "Content-Type": types[extname(relative)] || "application/octet-stream",
        "Cache-Control":
          relative === "sw.js" ? "no-cache" : "public, max-age=3600",
      });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as { port: number };
  try {
    await page.goto(`http://127.0.0.1:${address.port}${base}`);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect
      .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
      .toBe(true);
    await page.getByRole("button", { name: "Rozpocznij trening" }).click();
    await expect(page.locator(".training-state")).toBeVisible();
    await expandTraining(page);
    await page.getByRole("checkbox").first().check();
    await page.getByRole("button", { name: "Ustawienia", exact: true }).click();
    await page.getByRole("button", { name: "Dane", exact: true }).click();
    await expect(page).toHaveTitle("Stara wersja");
    published = true;
    await page
      .getByRole("button", { name: "Odśwież aplikację", exact: true })
      .click();
    await expect(page).toHaveTitle("Nowa wersja");
    await expect(page.getByRole("checkbox").first()).toBeChecked();
  } finally {
    await page.close();
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
