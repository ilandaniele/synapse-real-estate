/**
 * Masterplan frame cost on the real GPU. Needs the API and the showroom production build running.
 * Usage (from tests/): node perf/masterplan-frames.mjs [output.json] [screenshot folder]
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium, devices } from "@playwright/test";

const SHOWROOM = process.env.PERF_SHOWROOM ?? "http://localhost:3000";
const [output, shots] = process.argv.slice(2);
const DRAG_STEPS = 90;
const POINTER_SAMPLES = 40;

const PROFILES = [
  { name: "desktop", context: { viewport: { width: 1440, height: 900 } }, cpuSlowdown: 1 },
  { name: "phone-cpu-4x", context: devices["Pixel 7"], cpuSlowdown: 4 },
];

/** Counts the work of every frame that draws, and waits for the GPU so its time is included. */
function instrument() {
  const frames = [];
  let current = null;
  let context = null;
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    const gl = getContext.call(this, type, ...rest);
    if (type === "webgl2" && gl && !gl.instrumented) {
      gl.instrumented = true;
      const count = (triangles) => {
        if (!current) return;
        context = gl;
        current.draws += 1;
        current.triangles += triangles;
      };
      const { drawElements, drawArrays, drawElementsInstanced, linkProgram } = gl;
      gl.drawElements = (...a) => (count(a[1] / 3), drawElements.apply(gl, a));
      gl.drawArrays = (...a) => (count(a[2] / 3), drawArrays.apply(gl, a));
      gl.drawElementsInstanced = (...a) => (count((a[1] / 3) * a[4]), drawElementsInstanced.apply(gl, a));
      gl.linkProgram = (...a) => ((window.perfPrograms = (window.perfPrograms ?? 0) + 1), linkProgram.apply(gl, a));
    }
    return gl;
  };
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (callback) =>
    raf((time) => {
      current = { draws: 0, triangles: 0 };
      const start = performance.now();
      callback(time);
      const cpu = performance.now() - start;
      if (current.draws > 0) {
        context.readPixels(0, 0, 1, 1, context.RGBA, context.UNSIGNED_BYTE, new Uint8Array(4));
        frames.push({ ...current, cpu, total: performance.now() - start });
      }
      current = null;
    });
  window.perfFrames = frames;
  window.perfBlocked = [];
  new PerformanceObserver((list) => window.perfBlocked.push(...list.getEntries().map((e) => e.duration))).observe({ type: "longtask", buffered: true });
}

const round = (value) => Math.round(value * 100) / 100;
function summary(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const at = (q) => round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] ?? 0);
  return { median: at(0.5), p95: at(0.95), max: at(1) };
}

async function takeFrames(page) {
  const frames = await page.evaluate(() => window.perfFrames.splice(0));
  return {
    frames: frames.length,
    drawCalls: summary(frames.map((f) => f.draws)).median,
    triangles: Math.round(summary(frames.map((f) => f.triangles)).median),
    cpuMs: summary(frames.map((f) => f.cpu)),
    cpuAndGpuMs: summary(frames.map((f) => f.total)),
  };
}

async function measure(browser, { name, context: options, cpuSlowdown }) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  await page.addInitScript(instrument);
  await page.goto(`${SHOWROOM}/masterplan`);
  await page.locator('[data-testid^="masterplan-label-"]').first().waitFor({ timeout: 60_000 });
  await page.waitForTimeout(2000);
  const loadBlockedMs = Math.round(await page.evaluate(() => window.perfBlocked.reduce((sum, ms) => sum + ms, 0)));
  if (shots) {
    mkdirSync(shots, { recursive: true });
    await page.screenshot({ path: `${shots}/${name}.png` });
  }
  const gpu = await page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl");
    return gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
  });
  await (await context.newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: cpuSlowdown });
  await page.evaluate(() => window.perfFrames.splice(0));

  const pointer = summary(
    await page.evaluate((samples) => {
      const canvas = document.querySelector('[data-testid="masterplan-canvas"] canvas');
      const { left, top, width, height } = canvas.getBoundingClientRect();
      return Array.from({ length: samples }, (_, i) => {
        const init = { bubbles: true, pointerId: 1, clientX: left + width * (0.3 + (0.4 * i) / samples), clientY: top + height * 0.55 };
        const start = performance.now();
        canvas.dispatchEvent(new PointerEvent("pointermove", init));
        return performance.now() - start;
      });
    }, POINTER_SAMPLES),
  );
  const programs = await page.evaluate(() => window.perfPrograms);

  const box = await page.getByTestId("masterplan-canvas").boundingBox();
  await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.2);
  await page.mouse.down();
  await page.evaluate(() => window.perfFrames.splice(0));
  for (let i = 0; i < DRAG_STEPS; i++) {
    await page.mouse.move(box.x + box.width * (0.4 + (0.4 * i) / DRAG_STEPS), box.y + box.height * 0.2);
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
  }
  const orbit = await takeFrames(page);
  await page.mouse.up();
  await context.close();
  return { gpu, cpuSlowdown, loadBlockedMs, pointerMoveMs: pointer, orbit, programs };
}

const browser = await chromium.launch({ headless: true, channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--force_high_performance_gpu"] });
const results = {};
for (const profile of PROFILES) results[profile.name] = await measure(browser, profile);
await browser.close();
const json = JSON.stringify(results, null, 2);
if (output) writeFileSync(output, json);
console.log(json);
