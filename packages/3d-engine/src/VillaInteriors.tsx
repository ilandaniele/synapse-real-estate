"use client";

import { Component, Suspense, useEffect, type ReactNode } from "react";
import { LoaderUtils } from "three";
import { Html, useGLTF } from "@react-three/drei";
import type { Vec3 } from "./helpers";
import { attachInteriors, type PreparedModel } from "./scene-prep";

interface VillaInteriorsProps {
  url: string;
  model: PreparedModel;
  onAttached: (model: PreparedModel) => void;
  loadingLabel: string;
  labelPosition: Vec3;
}

/** Address of the masterplan's separate interiors file, or null when the model carries its own. */
export function interiorsUrl(modelUrl: string, sceneExtras: Record<string, unknown>): string | null {
  const file = sceneExtras.interiorsFile;
  return typeof file === "string" ? LoaderUtils.resolveURL(file, LoaderUtils.extractUrlBase(modelUrl)) : null;
}

function InteriorsLoader({ url, model, onAttached }: Pick<VillaInteriorsProps, "url" | "model" | "onAttached">) {
  const { scene } = useGLTF(url, false);
  useEffect(() => {
    attachInteriors(model, scene);
    onAttached(model);
  }, [model, scene, onAttached]);
  return null;
}

/** A failed download leaves the villa unfurnished instead of taking the masterplan down; opening the view again retries. */
class InteriorsBoundary extends Component<{ url: string; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: unknown): void {
    console.error("[masterplan] interiors failed to load", error);
    useGLTF.clear(this.props.url);
  }

  override render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}

/** Downloads the furnished interiors the first time a villa is seen without its roof. */
export function VillaInteriors({ url, model, onAttached, loadingLabel, labelPosition }: VillaInteriorsProps) {
  const loading = (
    <Html position={labelPosition} center zIndexRange={[19, 19]} style={{ pointerEvents: "none" }}>
      <span role="status" className="syn-mp-label" data-testid="masterplan-interiors-loading">
        {loadingLabel}
      </span>
    </Html>
  );
  return (
    <InteriorsBoundary url={url}>
      <Suspense fallback={loading}>
        <InteriorsLoader url={url} model={model} onAttached={onAttached} />
      </Suspense>
    </InteriorsBoundary>
  );
}
