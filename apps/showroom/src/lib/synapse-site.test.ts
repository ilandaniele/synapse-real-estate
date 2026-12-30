import { describe, expect, it } from "vitest";
import { annualMonthly, isSynapseHost, quote, siteLinks, synapseUrl } from "./synapse-site";

describe("quote", () => {
  it("picks the smallest plan that covers the active projects", () => {
    expect(quote({ projects: 2, modules: [] })).toMatchObject({ plan: { id: "estudio" }, monthly: 90, annualMonthly: 72 });
    expect(quote({ projects: 4, modules: [] })).toMatchObject({ plan: { id: "inmobiliaria-pro" }, monthly: 220, annualMonthly: 176 });
    expect(quote({ projects: 12, modules: [] }).plan.id).toBe("inmobiliaria-pro");
  });

  it("adds each project past the biggest plan and the chosen modules", () => {
    const result = quote({ projects: 15, modules: ["kiosco", "dominio"] });
    expect(result).toMatchObject({ plan: { id: "desarrolladora" }, base: 220, extras: 45, modules: 45, monthly: 310 });
    expect(result.annualMonthly).toBe(annualMonthly(310));
  });
});

describe("site hosts", () => {
  it("serves the Synapse site only on the www host", () => {
    expect(isSynapseHost("www.synapse-realty.duckdns.org")).toBe(true);
    expect(isSynapseHost("synapse-realty.duckdns.org")).toBe(false);
    expect(isSynapseHost(null)).toBe(false);
  });

  it("links the showroom and the admin next to the current host", () => {
    expect(siteLinks("www.synapse-realty.duckdns.org")).toEqual({
      showroomUrl: "https://synapse-realty.duckdns.org",
      adminUrl: "https://admin.synapse-realty.duckdns.org",
    });
    expect(siteLinks("localhost:3000")).toEqual({ showroomUrl: "http://localhost:3000", adminUrl: "http://localhost:3001" });
  });
});

describe("synapseUrl", () => {
  it("puts the Synapse page on the www host of the showroom", () => {
    expect(synapseUrl("https://synapse-realty.duckdns.org")).toBe("https://www.synapse-realty.duckdns.org");
  });
});
