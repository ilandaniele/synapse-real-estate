import { describe, expect, it } from "vitest";
import { currentUnitName, isProjectPath, whatsappLink } from "./whatsapp";

describe("whatsappLink", () => {
  it("keeps only the digits of the number and encodes the message", () => {
    expect(whatsappLink("+54 9 11 5555-0000", "Hola, ¿info de Villa 3?")).toBe(
      "https://wa.me/5491155550000?text=Hola%2C%20%C2%BFinfo%20de%20Villa%203%3F",
    );
  });
});

describe("currentUnitName", () => {
  const units = [
    { slug: "villa-3", code: "V3", name: "Villa 3" },
    { slug: "villa-6", code: "V6", name: "Villa 6" },
  ];

  it("reads the unit from the sheet, tour and reservation URLs", () => {
    expect(currentUnitName(units, "/unidades/villa-3", null)).toBe("Villa 3");
    expect(currentUnitName(units, "/tour/villa-6", null)).toBe("Villa 6");
    expect(currentUnitName(units, "/reservar/villa-3", "V6")).toBe("Villa 3");
  });

  it("uses the masterplan selection only on the masterplan", () => {
    expect(currentUnitName(units, "/masterplan", "V6")).toBe("Villa 6");
    expect(currentUnitName(units, "/contacto", "V6")).toBeUndefined();
  });

  it("returns nothing for the units list or an unknown slug", () => {
    expect(currentUnitName(units, "/unidades", "V3")).toBeUndefined();
    expect(currentUnitName(units, "/unidades/villa-99", null)).toBeUndefined();
  });
});

describe("isProjectPath", () => {
  it("treats a project and its unit, tour, reservation and masterplan pages as project pages", () => {
    for (const path of ["/proyectos/torre", "/unidades/villa-3", "/tour/villa-6", "/reservar/villa-3", "/masterplan"]) expect(isProjectPath(path), path).toBe(true);
  });

  it("treats the home, the project list and the contact page as company pages", () => {
    for (const path of ["/", "/proyectos", "/contacto"]) expect(isProjectPath(path), path).toBe(false);
  });
});
