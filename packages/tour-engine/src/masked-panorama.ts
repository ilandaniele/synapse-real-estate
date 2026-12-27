import type { Part, PartColors } from "./recolor";

export interface PanoramaRequest {
  panoramaUrl: string;
  masks: readonly string[];
  width: number;
}

/** A panorama ready to be painted; its pixels stay in the paint worker. */
export interface MaskedPanorama extends PanoramaRequest {
  parts: Part[];
}

interface PaintResults {
  parts: Part[];
  jpeg: Blob;
}
type Task = keyof PaintResults;

export interface PaintJob {
  id: number;
  task: Task;
  panorama: PanoramaRequest;
  colors: PartColors;
}
export type PaintReply = { id: number; result: PaintResults[Task] } | { id: number; error: string };

interface Pending {
  resolve: (result: never) => void;
  reject: (error: Error) => void;
}

const pending = new Map<number, Pending>();
let worker: Worker | null = null;
let lastId = 0;

function settle({ data }: MessageEvent<PaintReply>) {
  const job = pending.get(data.id);
  pending.delete(data.id);
  if ("error" in data) job?.reject(new Error(data.error));
  else job?.resolve(data.result as never);
}

function abandonWorker() {
  worker?.terminate();
  worker = null;
  for (const { reject } of pending.values()) reject(new Error("El navegador no pudo preparar la imagen."));
  pending.clear();
}

function paintWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL("./paint.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = settle;
    worker.onerror = abandonWorker;
  }
  return worker;
}

function run<T extends Task>(task: T, { panoramaUrl, masks, width }: PanoramaRequest, colors: PartColors = {}): Promise<PaintResults[T]> {
  return new Promise((resolve, reject) => {
    const id = ++lastId;
    pending.set(id, { resolve, reject });
    const absolute = (url: string) => new URL(url, window.location.href).href;
    const panorama = { panoramaUrl: absolute(panoramaUrl), masks: masks.map(absolute), width };
    paintWorker().postMessage({ id, task, panorama, colors } satisfies PaintJob);
  });
}

export async function loadMaskedPanorama(panoramaUrl: string, masks: readonly string[], width: number): Promise<MaskedPanorama> {
  const request = { panoramaUrl, masks, width };
  return { ...request, parts: await run("parts", request) };
}

export const recoloredJpeg = (panorama: PanoramaRequest, colors: PartColors): Promise<Blob> => run("jpeg", panorama, colors);
