import { describe, expect, it } from "vitest";
import { normalizeSearch, searchSite, type SearchEntry } from "./site-search";

const entries: SearchEntry[] = [
  { href: "/proyectos/torre", title: "Torre Los Álamos", detail: "Av. de los Álamos 1450", text: "Edificio en construcción con cocheras" },
  { href: "/proyectos/duplex", title: "Dúplex Las Acacias", detail: "Las Acacias 875", text: "Vivienda bifamiliar con patio" },
  { href: "/contacto", title: "Contacto", detail: "Página", text: "Escribinos y te respondemos" },
];

describe("searchSite", () => {
  it("ignores accents and case", () => {
    expect(normalizeSearch("  Dúplex ÁLAMOS ")).toBe("duplex alamos");
    expect(searchSite(entries, "alamos").map((e) => e.href)).toEqual(["/proyectos/torre"]);
    expect(searchSite(entries, "DUPLEX").map((e) => e.href)).toEqual(["/proyectos/duplex"]);
  });

  it("needs every word and finds words in the description", () => {
    expect(searchSite(entries, "patio bifamiliar").map((e) => e.href)).toEqual(["/proyectos/duplex"]);
    expect(searchSite(entries, "patio cocheras")).toEqual([]);
  });

  it("ranks title matches first and returns nothing for an empty query", () => {
    const withTitle = [...entries, { href: "/x", title: "Otro", detail: "", text: "cerca de la torre" }];
    expect(searchSite(withTitle, "torre").map((e) => e.href)).toEqual(["/proyectos/torre", "/x"]);
    expect(searchSite(entries, "   ")).toEqual([]);
  });
});
