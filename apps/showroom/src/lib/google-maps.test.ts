import { describe, expect, it } from "vitest";
import { maps3dScriptUrl, maps3dCenter } from "./google-maps";

describe("maps3dScriptUrl", () => {
  it("asks for the 3D maps library with the encoded key and the given callback", () => {
    const url = new URL(maps3dScriptUrl("a b&c", "onMaps"));
    expect(url.origin).toBe("https://maps.googleapis.com");
    expect(url.searchParams.get("key")).toBe("a b&c");
    expect(url.searchParams.get("libraries")).toBe("maps3d");
    expect(url.searchParams.get("callback")).toBe("onMaps");
  });
});

describe("maps3dCenter", () => {
  it("formats latitude, longitude and ground altitude for the 3D map element", () => {
    expect(maps3dCenter({ lat: 36.5, lng: -4.88 })).toBe("36.5,-4.88,0");
  });
});
