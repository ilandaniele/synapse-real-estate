import { describe, expect, it } from "vitest";
import { BoxGeometry, DoubleSide, FrontSide, Group, Mesh, MeshStandardMaterial, Raycaster, Vector3 } from "three";
import type { Unit } from "@synapse/contracts";
import { computeUnitVisual } from "./helpers";
import { applyUnitVisual, attachInteriors, CUT_HEIGHT, prepareModel, setCutaway, setInteriorGlow } from "./scene-prep";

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

function villa() {
  const root = new Group();
  const group = new Group();
  group.name = "Villa_01";
  group.position.y = 5;
  for (const part of ["Interior", "Garden"]) {
    const mesh = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
    mesh.name = `Villa_01_${part}`;
    group.add(mesh);
  }
  // GLTFLoader turns a multi-primitive node into a group whose meshes get an index suffix.
  const body = new Group();
  body.name = "Villa_01_Body";
  const wall = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
  wall.name = "Villa_01_Body_1";
  body.add(wall);
  group.add(body);
  root.add(group);
  return root;
}

const unit = { id: "u1", meshNames: ["Villa_01"] } as Unit;
const meshNamed = (model: ReturnType<typeof prepareModel>, name: string) => model.root.getObjectByName(name) as Mesh<BoxGeometry, MeshStandardMaterial>;

describe("prepareModel", () => {
  it("measures the building from its walls, roof and interior, leaving the garden out", () => {
    const source = villa();
    const garden = source.getObjectByName("Villa_01_Garden") as Mesh;
    garden.position.x = 20;
    const node = prepareModel(source, [unit]).units.get("u1")!;
    expect(node.box.max[0]).toBeGreaterThan(20);
    expect(node.building.max[0]).toBeCloseTo(0.5);
    expect(node.building.min[1]).toBeCloseTo(4.5);
  });
});

describe("work the renderer and the pointer can skip", () => {
  it("hides the interior of a villa that is not listed", () => {
    const model = prepareModel(villa(), []);
    expect(meshNamed(model, "Villa_01_Interior").visible).toBe(false);
  });

  it("picks walls, never the hidden furniture or the trees", () => {
    const source = villa();
    const trees = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
    trees.name = "Trees";
    source.add(trees);
    const model = prepareModel(source, [unit]);
    const hits = new Raycaster(new Vector3(0, 20, 0), new Vector3(0, -1, 0)).intersectObject(model.root, true);
    expect(new Set(hits.map((hit) => hit.object.name))).toEqual(new Set(["Villa_01_Garden", "Villa_01_Body_1"]));
  });

  it("recompiles a material only when it starts or stops being see-through", () => {
    const model = prepareModel(villa(), [unit]);
    const node = model.units.get("u1")!;
    const wall = meshNamed(model, "Villa_01_Body_1").material;
    const paint = (opacity: number, hovered: boolean) =>
      applyUnitVisual(node, "AVAILABLE", computeUnitVisual({ selected: false, hovered, filterOpacity: opacity }), model.base);
    const start = wall.version;
    paint(1, true);
    expect(wall.emissiveIntensity).toBeGreaterThan(0);
    expect(wall.version).toBe(start);
    paint(0.35, false);
    expect(wall.version).toBe(start + 1);
  });
});

describe("attachInteriors", () => {
  const split = () => {
    const main = villa();
    main.getObjectByName("Villa_01_Interior")!.removeFromParent();
    const interiors = villa();
    for (const part of ["Garden", "Body"]) interiors.getObjectByName(`Villa_01_${part}`)!.removeFromParent();
    return { main, interiors };
  };

  it("furnishes a villa with its own materials, hidden until it is cut", () => {
    const { main, interiors } = split();
    const model = prepareModel(main, [unit]);
    attachInteriors(model, interiors);
    const interior = meshNamed(model, "Villa_01_Interior");
    expect(interior.parent?.name).toBe("Villa_01");
    expect(interior.visible).toBe(false);
    expect(interior.material).not.toBe((interiors.getObjectByName("Villa_01_Interior") as Mesh).material);

    setCutaway(model, "u1");
    expect(interior.visible).toBe(true);
    expect(interior.material.clippingPlanes).toHaveLength(1);
  });

  it("does nothing the second time", () => {
    const { main, interiors } = split();
    const model = prepareModel(main, [unit]);
    attachInteriors(model, interiors);
    attachInteriors(model, interiors);
    expect(model.units.get("u1")!.interior).toHaveLength(1);
  });

  it("keeps the interiors of an unlisted villa hidden", () => {
    const { main, interiors } = split();
    const model = prepareModel(main, []);
    attachInteriors(model, interiors);
    expect(meshNamed(model, "Villa_01_Interior").visible).toBe(false);
  });
});

describe("setCutaway", () => {
  it("hides interiors until a villa is cut, then clips its walls above the ground floor", () => {
    const model = prepareModel(villa(), [unit]);
    const body = meshNamed(model, "Villa_01_Body_1");
    const interior = meshNamed(model, "Villa_01_Interior");
    const garden = meshNamed(model, "Villa_01_Garden");
    expect(interior.visible).toBe(false);

    setCutaway(model, "u1");
    expect(interior.visible).toBe(true);
    expect(body.material.side).toBe(DoubleSide);
    const [plane] = body.material.clippingPlanes ?? [];
    expect(plane?.distanceToPoint(new Vector3(0, 5 + CUT_HEIGHT - 0.1, 0))).toBeGreaterThan(0);
    expect(plane?.distanceToPoint(new Vector3(0, 5 + CUT_HEIGHT + 0.1, 0))).toBeLessThan(0);
    expect(interior.material.clippingPlanes).toHaveLength(1);
    expect(garden.material.clippingPlanes ?? []).toHaveLength(0);

    setCutaway(model, null);
    expect(interior.visible).toBe(false);
    expect(body.material.side).toBe(FrontSide);
    expect(body.material.clippingPlanes ?? []).toHaveLength(0);
  });
});
