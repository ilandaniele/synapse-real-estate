import { recolor, type MaskedPanorama, type PartColors } from "./recolor";

const JPEG_QUALITY = 0.92;

function canvasOf(width: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = width / 2;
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

export async function loadMaskedPanorama(panoramaUrl: string, masks: readonly string[], width: number): Promise<MaskedPanorama> {
  const [image, first, second] = await Promise.all([panoramaUrl, masks[0]!, masks[1]!].map((url) => readPixels(url, width)));
  return { image: image!, masks: [first!, second!] };
}

export function recoloredJpeg(source: MaskedPanorama, colors: PartColors): Promise<Blob> {
  const width = Math.sqrt(source.image.length / 2);
  const { canvas, context } = canvasOf(width);
  context.putImageData(new ImageData(recolor(source, colors), width, width / 2), 0, 0);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No se pudo generar la imagen."))), "image/jpeg", JPEG_QUALITY),
  );
}
