/**
 * Main-thread stalls while painting a room and frames drawn by the villa walk, on the real GPU.
 * Needs the showroom production build and an API whose database was seeded with the Blender tours.
 * Usage (from tests/): node perf/tour-cost.mjs [tour path]
 */
import { chromium } from "@playwright/test";

const SHOWROOM = process.env.PERF_SHOWROOM ?? "http://localhost:3000";
const TOUR = process.argv[2] ?? "/tour/villa-6?scene=living";
const SWATCH_ROUNDS = ["olive", "blue", "sand"];
const PARTS = ["sofa", "walls", "floor"];
const CPU_SLOWDOWNS = [1, 4];
const IDLE_MS = 3000;

function instrument() {
  window.perfStalls = [];
  window.perfDraws = 0;
  new PerformanceObserver((list) => window.perfStalls.push(...list.getEntries().map((e) => e.duration))).observe({ type: "longtask" });
  const draw = WebGL2RenderingContext.prototype.drawElements;
  let drawnThisFrame = false;
  WebGL2RenderingContext.prototype.drawElements = function (...args) {
    if (!drawnThisFrame) {
      drawnThisFrame = true;
      window.perfDraws += 1;
      queueMicrotask(() => (drawnThisFrame = false));
    }
    return draw.apply(this, args);
  };
}

const takeStalls = async (page) => {
  const stalls = await page.evaluate(() => window.perfStalls.splice(0));
  return { count: stalls.length, longestMs: Math.round(Math.max(0, ...stalls)), totalMs: Math.round(stalls.reduce((a, b) => a + b, 0)) };
};

async function framesDuring(page, action) {
  const before = await page.evaluate(() => window.perfDraws);
  await action();
  return (await page.evaluate(() => window.perfDraws)) - before;
}

async function measurePaint(page) {
  await page.getByTestId("tour-colors-button").click();
  await page.getByTestId("tour-part-sofa").waitFor({ timeout: 60_000 });
  const load = await takeStalls(page);
  const status = page.getByTestId("tour-colors-panel").getByRole("status");
  const start = Date.now();
  for (const [i, part] of PARTS.entries()) {
    await page.getByTestId(`tour-part-${part}`).click();
    await page.getByTestId(`tour-swatch-${SWATCH_ROUNDS[i]}`).click();
    await page.waitForTimeout(1500);
  }
  await status.filter({ hasNotText: /aplicando/i }).waitFor({ timeout: 60_000 });
  return { load, paint: await takeStalls(page), wallMs: Date.now() - start };
}

async function measureWalk(page) {
  await page.keyboard.press("Escape");
  await page.getByTestId("tour-walk-toggle").click();
  await page.locator('[data-testid="villa-walk"][data-ready="true"]').waitFor({ timeout: 60_000 });
  await page.waitForTimeout(2000);
  const idle = await framesDuring(page, () => page.waitForTimeout(IDLE_MS));
  const walking = await framesDuring(page, async () => {
    await page.keyboard.down("KeyW");
    await page.waitForTimeout(1000);
    await page.keyboard.up("KeyW");
  });
  const idleAgain = await framesDuring(page, () => page.waitForTimeout(IDLE_MS));
  return { idleFramesIn3s: idle, walkingFramesIn1s: walking, idleAfterWalkingIn3s: idleAgain };
}

const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--force_high_performance_gpu"] });
for (const rate of CPU_SLOWDOWNS) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "es-ES" });
  const page = await context.newPage();
  page.on("pageerror", (error) => console.error(error.message));
  await page.addInitScript(instrument);
  await page.goto(`${SHOWROOM}${TOUR}`);
  await page.getByTestId("tour-colors-button").waitFor({ timeout: 60_000 });
  await page.waitForTimeout(2000);
  await (await context.newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate });
  await takeStalls(page);
  const paint = await measurePaint(page);
  const walk = rate === 1 ? await measureWalk(page) : undefined;
  console.log(JSON.stringify({ cpuSlowdown: rate, ...paint, walk }));
  await context.close();
}
await browser.close();
