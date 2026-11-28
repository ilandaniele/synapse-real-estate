import { describe, expect, it } from "vitest";
import { paymentBreakdown } from "./payments";

describe("paymentBreakdown", () => {
  it("splits the price into a down payment and equal installments", () => {
    expect(paymentBreakdown("700000.00", 30, 24)).toEqual({ downPayment: "210000.00", balance: "490000.00", installment: "20416.67" });
  });

  it("leaves the balance for handover when there are no installments", () => {
    expect(paymentBreakdown("500000", 40, 0)).toEqual({ downPayment: "200000.00", balance: "300000.00", installment: null });
  });

  it("rounds the down payment to the cent and never undercharges the installments", () => {
    const { downPayment, installment } = paymentBreakdown("100.01", 33, 3);
    expect(downPayment).toBe("33.00");
    expect(installment).toBe("22.34");
  });

  it("handles a full up-front payment", () => {
    expect(paymentBreakdown("1000", 100, 12)).toEqual({ downPayment: "1000.00", balance: "0.00", installment: null });
  });
});
