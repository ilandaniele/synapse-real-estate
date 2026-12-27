import type { PaintJob, PaintReply, PanoramaRequest } from "./masked-panorama";
import { recolor, visibleParts, type PanoramaPixels } from "./recolor";

const JPEG_QUALITY = 0.92;
/** The pixels of a room take up to 100 MB: they are dropped when nobody paints for a while. */
const KEEP_PIXELS_MS = 60_000;

let loaded: { key: string; pixels: Promise<PanoramaPixels> } | null = null;
let dropTimer: ReturnType<typeof setTimeout> | undefined;

function canvasOf(width: number) {
  const canvas = new OffscreenCanvas(width, width / 2);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("El navegador no pudo preparar la imagen.");
  return { canvas, context };
}

async function readPixels(url: string, width: number): Promise<Uint8ClampedArray> {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Esta vista todavía no tiene preparadas las zonas para cambiar materiales.");
  const bitmap = await createImageBitmap(await response.blob());
  const { context } = canvasOf(width);
  context.drawImage(bitmap, 0, 0, width, width / 2);
  bitmap.close();
  return context.getImageData(0, 0, width, width / 2).data;
}

async function loadPixels({ panoramaUrl, masks, width }: PanoramaRequest): Promise<PanoramaPixels> {
  const [image, first, second] = await Promise.all([panoramaUrl, masks[0]!, masks[1]!].map((url) => readPixels(url, width)));
  return { image: image!, masks: [first!, second!] };
}

function drop() {
  clearTimeout(dropTimer);
  loaded = null;
}

async function pixelsOf(panorama: PanoramaRequest): Promise<PanoramaPixels> {
  const key = `${panorama.panoramaUrl}@${panorama.width}`;
  if (loaded?.key !== key) loaded = { key, pixels: loadPixels(panorama) };
  const { pixels } = loaded;
  clearTimeout(dropTimer);
  dropTimer = setTimeout(drop, KEEP_PIXELS_MS);
  try {
    return await pixels;
  } catch (error) {
    if (loaded?.pixels === pixels) drop();
    throw error;
  }
}

async function perform({ task, panorama, colors }: PaintJob) {
  const pixels = await pixelsOf(panorama);
  if (task === "parts") return visibleParts(pixels.masks);
  const { canvas, context } = canvasOf(panorama.width);
  context.putImageData(new ImageData(recolor(pixels, colors), panorama.width, panorama.width / 2), 0, 0);
  return canvas.convertToBlob({ type: "image/jpeg", quality: JPEG_QUALITY });
}

self.onmessage = async ({ data }: MessageEvent<PaintJob>) => {
  const { id } = data;
  let reply: PaintReply;
  try {
    reply = { id, result: await perform(data) };
  } catch (error) {
    reply = { id, error: error instanceof Error ? error.message : "No se pudo generar la imagen." };
  }
  self.postMessage(reply);
};
