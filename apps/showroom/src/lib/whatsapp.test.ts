import { describe, expect, it } from "vitest";
import { whatsappLink } from "./whatsapp";

describe("whatsappLink", () => {
  it("keeps only the digits of the number and encodes the message", () => {
    expect(whatsappLink("+54 9 11 5555-0000", "Hola, ¿info de Villa 3?")).toBe(
      "https://wa.me/5491155550000?text=Hola%2C%20%C2%BFinfo%20de%20Villa%203%3F",
    );
  });
});
