import { expect, test, type Page } from "@playwright/test";
import { buildIfc } from "../../tools/cad-importer/test/ifc-fixture";
import { adminLogin, API, PNG_1X1 } from "./helpers";

const ADMIN_API = `${API}/api/v1/admin`;

async function importFile(page: Page, filename: string, bytes: Buffer) {
  const ticket = await page.request.post(`${ADMIN_API}/assets/uploads`, {
    data: { filename, size: bytes.length, contentType: "application/octet-stream" },
  });
  expect(ticket.status()).toBe(201);
  const { assetId, uploadUrl } = await ticket.json();
  const upload = await page.request.put(uploadUrl, { headers: { "content-type": "application/octet-stream" }, data: bytes });
  expect(upload.status()).toBe(200);
  const queued = await page.request.post(`${ADMIN_API}/jobs`, { data: { kind: "IMPORT", assetId } });
  expect(queued.ok()).toBe(true);
  return (await queued.json()).id as string;
}

async function finishedJob(page: Page, id: string) {
  const read = async () => (await page.request.get(`${ADMIN_API}/jobs/${id}`)).json();
  await expect.poll(async () => (await read()).status, { timeout: 30_000 }).not.toMatch(/PENDING|PROCESSING/);
  return read();
}

test("la API compilada convierte un plano IFC y procesa una imagen", async ({ page }) => {
  await adminLogin(page);

  const model = await finishedJob(page, await importFile(page, "villas.ifc", Buffer.from(buildIfc(["Villa_01"]))));
  expect(model.error).toBeNull();
  expect(model.status).toBe("REQUIRES_REVIEW");

  const image = await finishedJob(page, await importFile(page, "foto.png", PNG_1X1));
  expect(image.error).toBeNull();
  expect(image.status).toBe("COMPLETED");
});
