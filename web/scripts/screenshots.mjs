// Usage: node scripts/screenshots.mjs <output-dir>
// Serves the built site (run `npm run build` first) and saves <device>-<scene>.png for each
// device and scene. Fails if the page logs an error. Set CHROMIUM_PATH to use a browser that
// Playwright did not install itself.
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { preview } from "vite";

const devices = [
  { name: "phone", viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  { name: "ipad-landscape", viewport: { width: 1194, height: 834 }, deviceScaleFactor: 1, hasTouch: true },
  { name: "desktop", viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
];

const outputDir = resolve(process.argv[2] ?? "screenshots");
await mkdir(outputDir, { recursive: true });

const server = await preview({ preview: { port: 4173, strictPort: false }, logLevel: "warn" });
const baseUrl = server.resolvedUrls.local[0];
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ["--autoplay-policy=no-user-gesture-required"],
});
const errors = [];

try {
  for (const { name, ...options } of devices) {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    page.on("pageerror", (error) => errors.push(`${name}: ${error.message}`));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(`${name}: ${message.text()}`);
    });
    const shoot = async (scene) => {
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${outputDir}/${name}-${scene}.png` });
    };

    await page.goto(baseUrl);
    await page.locator("[data-role=noteSet]").selectOption("new");
    await page.getByRole("button", { name: "Triad" }).click();
    await page.getByRole("button", { name: "Upper re" }).click();
    await shoot("note-set-editor");
    await page.getByRole("button", { name: "Cancel" }).click();
    await page.getByRole("button", { name: "Start" }).click();
    await page.getByText("Which note was it?").waitFor();
    await shoot("practice");
    await page.keyboard.press("s");
    await page.locator(".feedback.answer").waitFor();
    await shoot("answered");
    for (let question = 2; question <= 5; question++) {
      await page.keyboard.press("Enter");
      await page.keyboard.press("s");
    }
    await page.keyboard.press("Escape");
    await page.getByText("Session ended").waitFor();
    await shoot("summary");
    await page.getByRole("link", { name: "Progress" }).click();
    await shoot("progress");
    await page.getByRole("link", { name: "Settings" }).click();
    await shoot("settings");
    await context.close();
  }
} finally {
  await browser.close();
  await new Promise((done) => server.httpServer.close(done));
}

if (errors.length > 0) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(`Saved screenshots to ${outputDir}`);
