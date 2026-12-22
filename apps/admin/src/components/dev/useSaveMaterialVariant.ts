"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Job, Scene } from "@synapse/contracts";
import { api } from "@/lib/api";
import { slugifyText } from "@/lib/format";
import { loadMaskedPanorama, recoloredJpeg } from "@/lib/masked-panorama";
import { isActiveJob, keys } from "@/lib/queries";
import type { PartColors } from "@/lib/recolor";
import { uploadAsset } from "@/lib/upload";

const OUTPUT_WIDTH = 4096;
const POLL_MS = 3_000;
const JOB_TIMEOUT_MS = 10 * 60_000;

async function processPanorama(assetId: string): Promise<void> {
  let job = await api<Job>("/admin/jobs", { method: "POST", body: { kind: "IMPORT", assetId } });
  const deadline = Date.now() + JOB_TIMEOUT_MS;
  while (isActiveJob(job)) {
    if (Date.now() > deadline) throw new Error("El servidor está tardando demasiado. Revisá el proceso en «Procesos» y volvé a intentar.");
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    job = await api<Job>(`/admin/jobs/${job.id}`);
  }
  if (job.status !== "COMPLETED") throw new Error(job.error ?? "No se pudo procesar la imagen.");
}

export const variantSlug = (scene: Scene, label: string) => slugifyText(`${scene.slug}-${label}`);

/** Renders the chosen colors at full size, processes them like any uploaded panorama and adds them as a variant of the scene. */
export function useSaveMaterialVariant(scene: Scene, masks: readonly string[]) {
  const queryClient = useQueryClient();
  const [step, setStep] = useState("");
  const save = useMutation({
    mutationFn: async ({ colors, label }: { colors: PartColors; label: string }) => {
      const slug = variantSlug(scene, label);
      setStep("Generando la imagen…");
      const jpeg = await recoloredJpeg(await loadMaskedPanorama(scene.panoramaUrl, masks, OUTPUT_WIDTH), colors);
      const file = new File([jpeg], `${slug}.jpg`, { type: "image/jpeg" });
      const panoramaAssetId = await uploadAsset(file, (fraction) => setStep(`Subiendo… ${Math.round(fraction * 100)} %`));
      setStep("Preparando el recorrido… puede tardar un par de minutos.");
      await processPanorama(panoramaAssetId);
      return api<Scene>(`/admin/developments/${scene.developmentId}/scenes`, {
        method: "POST",
        body: {
          unitId: scene.unitId,
          slug,
          name: scene.name,
          sortOrder: scene.sortOrder,
          panoramaAssetId,
          initialView: scene.initialView,
          floorPlanPoint: scene.floorPlanPoint,
          variantOf: scene.id,
          variantLabel: label,
        },
      });
    },
    onSuccess: () => {
      for (const queryKey of [keys.scenes(scene.developmentId), keys.assets, keys.jobs]) void queryClient.invalidateQueries({ queryKey });
    },
  });
  return { ...save, step };
}
