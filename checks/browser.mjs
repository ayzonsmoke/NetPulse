import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
const executablePath =
  process.env.CHROME_PATH ||
  (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
const browser = await chromium.launch({ executablePath });
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(8000);
  const errors = [];
  p.on("pageerror", (err) => errors.push(err.message));
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const close = () => click("Close");
  const layout = async () =>
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    );
  await p.goto(process.env.BASE_URL || "http://127.0.0.1:5173/");
  await p.locator(".hero").waitFor();
  for (const width of [320, 375, 414, 620, 768, 810, 940, 1024, 1280, 1600]) {
    await p.setViewportSize({ width, height: 850 });
    await layout();
  }
  await click("Night theme");
  await p.reload();
  await p.getByLabel("Light theme").waitFor();
  await p.locator(".hour.down").first().click();
  await p.locator("dialog .event").first().click();
  await p.getByRole("slider").press("End");
  await p.locator("dialog .diagnosis").getByText("Connection stable").waitFor();
  await click("Jump to start");
  await p
    .locator("dialog .diagnosis")
    .getByText("No targets responded")
    .waitFor();
  const exported = p.waitForEvent("download");
  await click("Export checks");
  assert.match((await exported).suggestedFilename(), /incident-.+csv/);
  await close();
  await click("Light theme");
  await click("Run test");
  await p.getByText("Real-time applications").waitFor();
  await click("Done");
  await click("Last 1 hour");
  await click("Last 24 hours");
  await click("History");
  await p.locator(".event").first().click();
  await p.getByRole("dialog").waitFor();
  await close();
  await p.locator(".days button").last().click();
  await click("Reports");
  const downloaded = p.waitForEvent("download");
  await click("CSV");
  assert.match((await downloaded).suggestedFilename(), /Demo.*csv/);
  await click("Overview");
  await click("Expand chart");
  await p.locator("dialog .small .btn").click();
  await p.locator("dialog .menu button").nth(2).click();
  await close();
  await click("Manage servers");
  await p.getByRole("checkbox").first().uncheck();
  await click("Done");
  assert.equal(await p.locator(".server").count(), 3);
  await click("Settings");
  await click("Pause monitoring");
  await click("Resume");
  // Use controlled HTTP results so this suite never contacts a third party.
  await p.route("https://**/*", (r) =>
    r.request().url().includes("google")
      ? r.abort()
      : r.fulfill({ status: 204 }),
  );
  await click("Demo mode");
  await p.getByText("Browser mode").click();
  await p.getByText("Partial reachability").waitFor();
  // The first reading is painted before its IndexedDB transaction commits.
  await p.waitForFunction(async () => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open("NetPulse");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      return await new Promise((resolve, reject) => {
        const count = db.transaction("Browser").objectStore("Browser").count();
        count.onsuccess = () => resolve(count.result > 0);
        count.onerror = () => reject(count.error);
      });
    } finally {
      db.close();
    }
  });
  await p.reload();
  await p.getByText("Partial reachability").waitFor();
  await click("Reports");
  await p.getByText("Measurement rounds").waitFor();
  await p.waitForFunction(() => {
    const label = [...document.querySelectorAll(".report .detail")].find((el) =>
      el.textContent.includes("Measurement rounds"),
    );
    return Number(label?.querySelector("strong")?.textContent) >= 2;
  });
  await p.setViewportSize({ width: 375, height: 800 });
  await layout();
  await click("Overview");
  await click("Settings");
  await click("Delete history");
  await click("Delete history");
  await p.getByText("Waiting for measurements").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Dashboard, test, history, export, controls, storage, simulated browser failures and viewport checks passed",
  );
} finally {
  await browser.close();
}
