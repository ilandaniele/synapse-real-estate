import { describe, expect, it } from "vitest";
import type { DevelopmentManifest, Scene } from "@synapse/contracts";
import { localizeManifest, masterplanModelUrl, sceneVariants, scenesForUnit, SITE_MODEL_URL, unitHasTour, withVariant } from "./manifest";

const manifest = {
  version: 1,
  development: { name: "Lomas", tagline: "Villas junto al mar", translations: { en: { tagline: "Villas by the sea" } } },
  units: [{ name: "Villa Uno", description: "Luminosa", translations: { en: { name: "Villa One", description: "" } } }],
  scenes: [
    {
      name: "Salón",
      translations: { en: { name: "Living room" } },
      hotspots: [{ label: "Cocina", translations: { en: { label: "Kitchen" } } }],
    },
  ],
  floorPlans: [{ name: "Planta baja", translations: {} }],
  gallery: [{ title: "Piscina", translations: { en: { title: "Pool" } } }],
  pointsOfInterest: [{ name: "Playa", distanceText: "5 min a pie", description: "Arena", translations: { en: { name: "Beach", description: "Sand" } } }],
  constructionUpdates: [{ title: "Estructura", description: "Hormigón", translations: { en: { title: "Structure" } } }],
  amenities: [{ name: "Gimnasio", description: "24 h", translations: { en: { name: "Gym" } } }],
  paymentPlans: [{ name: "Financiación en obra", description: "Sin interés", translations: { en: { name: "Pay during construction" } } }],
} as unknown as DevelopmentManifest;

describe("localizeManifest", () => {
  it("overlays the English text on every entity, nested hotspots included", () => {
    const en = localizeManifest(manifest, "en");
    expect(en.development.tagline).toBe("Villas by the sea");
    expect(en.units[0]).toMatchObject({ name: "Villa One", description: "Luminosa" });
    expect(en.scenes[0]).toMatchObject({ name: "Living room", hotspots: [{ label: "Kitchen" }] });
    expect(en.floorPlans[0]?.name).toBe("Planta baja");
    expect(en.gallery[0]?.title).toBe("Pool");
    expect(en.pointsOfInterest[0]).toMatchObject({ name: "Beach", distanceText: "5 min a pie", description: "Sand" });
    expect(en.constructionUpdates[0]).toMatchObject({ title: "Structure", description: "Hormigón" });
    expect(en.amenities[0]).toMatchObject({ name: "Gym", description: "24 h" });
    expect(en.paymentPlans[0]).toMatchObject({ name: "Pay during construction", description: "Sin interés" });
  });

  it("keeps the Spanish base text for the default locale", () => {
    const es = localizeManifest(manifest, "es");
    expect(es.units[0]?.name).toBe("Villa Uno");
    expect(es.scenes[0]?.hotspots[0]?.label).toBe("Cocina");
  });
});

describe("material variants", () => {
  const scene = (id: string, extra: object = {}) =>
    ({ id, slug: id, unitId: "u1", sortOrder: 1, panoramaUrl: `/${id}.jpg`, previewUrl: null, thumbnailUrl: null, cubeMap: null, hotspots: [], variantOf: null, variantLabel: null, ...extra }) as unknown as Scene;
  const base = scene("living", { hotspots: [{ id: "h1" }] });
  const variant = scene("living-b", { variantOf: "living", variantLabel: "Porcelanato", previewUrl: "/b-preview.jpg" });
  const scenes = [base, variant, scene("cocina", { sortOrder: 2 })];

  it("keeps variants out of the room list and the tour check", () => {
    expect(scenesForUnit(scenes, "u1").map((s) => s.id)).toEqual(["living", "cocina"]);
    expect(unitHasTour([variant], "u1")).toBe(false);
  });

  it("lists the variants of a room", () => {
    expect(sceneVariants(scenes, "living")).toEqual([variant]);
    expect(sceneVariants(scenes, "cocina")).toEqual([]);
  });

  it("shows the variant panorama inside the base room", () => {
    expect(withVariant(base, variant)).toMatchObject({ id: "living", slug: "living", hotspots: [{ id: "h1" }], panoramaUrl: "/living-b.jpg", previewUrl: "/b-preview.jpg" });
  });
});

describe("masterplanModelUrl", () => {
  const tower = { markerPosition: [0, 0, 0] as [number, number, number] };
  const unplaced = { markerPosition: null };

  it("uses the development's own model when it has one", () => {
    expect(masterplanModelUrl("/storage/masterplan.glb", [tower])).toBe("/storage/masterplan.glb");
  });

  it("falls back to the plain site when only a placed tower exists", () => {
    expect(masterplanModelUrl(null, [unplaced, tower])).toBe(SITE_MODEL_URL);
  });

  it("has no masterplan without a model or a placed tower", () => {
    expect(masterplanModelUrl(null, [unplaced])).toBeNull();
    expect(masterplanModelUrl(null, [])).toBeNull();
  });
});
