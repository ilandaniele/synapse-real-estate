import { describe, expect, it } from "vitest";
import { organizationFromHost } from "./organization-host";

describe("organizationFromHost", () => {
  const base = "showroom.example.com";

  it("reads the organization from the subdomain of the base domain", () => {
    expect(organizationFromHost("acme.showroom.example.com", base, "demo")).toBe("acme");
    expect(organizationFromHost("Acme-Propiedades.showroom.example.com:443", base, "demo")).toBe("acme-propiedades");
  });

  it("falls back on the base domain itself, other hosts, nested or invalid subdomains, or no base domain", () => {
    expect(organizationFromHost("showroom.example.com", base, "demo")).toBe("demo");
    expect(organizationFromHost("localhost:3000", base, "demo")).toBe("demo");
    expect(organizationFromHost("a.b.showroom.example.com", base, "demo")).toBe("demo");
    expect(organizationFromHost("-x.showroom.example.com", base, "demo")).toBe("demo");
    expect(organizationFromHost("evilshowroom.example.com", base, "demo")).toBe("demo");
    expect(organizationFromHost("acme.showroom.example.com", "", "demo")).toBe("demo");
  });
});
