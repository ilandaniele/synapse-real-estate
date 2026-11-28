import { describe, expect, it } from "vitest";
import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from "three";
import { prepareModel, setInteriorGlow } from "./scene-prep";

function scene() {
  const root = new Group();
  for (const name of ["Glass_Tinted", "Render_White"]) {
    const material = new MeshStandardMaterial();
    material.name = name;
    root.add(new Mesh(new BoxGeometry(), material));
  }
  return root;
}

const materialNamed = (root: Group, name: string) => {
  let found: MeshStandardMaterial | undefined;
  root.traverse((c) => {
    if (c instanceof Mesh && (c.material as MeshStandardMaterial).name === name) found = c.material as MeshStandardMaterial;
  });
  return found!;
};

describe("setInteriorGlow", () => {
  it("lights only glazing and restores it when the glow goes back to zero", () => {
    const model = prepareModel(scene(), []);
    const glass = materialNamed(model.root as Group, "Glass_Tinted");
    const wall = materialNamed(model.root as Group, "Render_White");

    setInteriorGlow(model, 1);
    expect(glass.emissiveIntensity).toBeGreaterThan(0);
    expect(model.base.get(glass)?.emissiveIntensity).toBe(glass.emissiveIntensity);
    expect(wall.emissiveIntensity).toBe(1);
    expect(wall.emissive.getHex()).toBe(0);

    setInteriorGlow(model, 0);
    expect(glass.emissive.getHex()).toBe(0);
    expect(model.base.get(glass)?.emissive.getHex()).toBe(0);
  });
});
