import { describe, expect, it } from "vitest";
import { isAllowedOrigin } from "../src/lib/origins";

describe("isAllowedOrigin", () => {
  const allowed = ["http://localhost:3000", "https://*.showroom.example.com"];

  it("accepts exact origins and one subdomain label under a wildcard entry", () => {
    expect(isAllowedOrigin("http://localhost:3000", allowed)).toBe(true);
    expect(isAllowedOrigin("https://acme.showroom.example.com", allowed)).toBe(true);
    expect(isAllowedOrigin("https://acme-propiedades.showroom.example.com", allowed)).toBe(true);
  });

  it("rejects other schemes, nested labels, look-alike hosts and the bare base domain", () => {
    expect(isAllowedOrigin("http://acme.showroom.example.com", allowed)).toBe(false);
    expect(isAllowedOrigin("https://a.b.showroom.example.com", allowed)).toBe(false);
    expect(isAllowedOrigin("https://evilshowroom.example.com", allowed)).toBe(false);
    expect(isAllowedOrigin("https://acme.showroom.example.com.evil.io", allowed)).toBe(false);
    expect(isAllowedOrigin("https://showroom.example.com", allowed)).toBe(false);
    expect(isAllowedOrigin("https://evil.example", allowed)).toBe(false);
  });
});
