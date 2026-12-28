import { describe, expect, it } from "vitest";
import type { DevelopmentManifest } from "@synapse/contracts";
import { projectPath, shareDescription, unitPhoto } from "./share-text";

describe("shareDescription", () => {
  it("joins the texts as sentences and skips the empty ones", () => {
    expect(shareDescription("Casas con jardín", "", "Listas para habitar.")).toBe("Casas con jardín. Listas para habitar.");
  });

  it("cuts long texts at a word", () => {
    const text = shareDescription("palabra ".repeat(60));
    expect(text.length).toBeLessThanOrEqual(200);
    expect(text).toMatch(/palabra…$/);
  });

  it("leaves no full stop before the ellipsis", () => {
    expect(shareDescription(`${"a".repeat(194)}. Otra frase larga`)).toBe(`${"a".repeat(194)}…`);
  });
});

describe("unitPhoto", () => {
  const manifest = {
    development: { heroImageUrl: "/portada.jpg" },
    gallery: [
      { unitId: null, imageUrl: "/comun.jpg", sortOrder: 0 },
      { unitId: "u1", imageUrl: "/segunda.jpg", sortOrder: 2 },
      { unitId: "u1", imageUrl: "/primera.jpg", sortOrder: 1 },
    ],
  } as unknown as DevelopmentManifest;

  it("prefers the first photo of the unit", () => {
    expect(unitPhoto(manifest, { id: "u1" })).toBe("/primera.jpg");
  });

  it("falls back to the cover of the project", () => {
    expect(unitPhoto(manifest, { id: "u2" })).toBe("/portada.jpg");
  });
});

describe("projectPath", () => {
  it("names the project only when it is not the main one", () => {
    expect(projectPath("/unidades/a", "principal", "principal")).toBe("/unidades/a");
    expect(projectPath("/unidades/a", "duplex", "principal")).toBe("/unidades/a?proyecto=duplex");
  });
});
