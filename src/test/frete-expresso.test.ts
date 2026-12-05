import { describe, expect, it } from "vitest";
import { expressShipping } from "@/lib/fruitfy.server";

describe("frete expresso", () => {
  it("fica entre R$ 14 e R$ 19,99, sempre com centavos quebrados", () => {
    for (let i = 0; i < 2000; i++) {
      const v = expressShipping(String(10000000 + i * 4999).slice(0, 8))!;
      expect(v).toBeGreaterThanOrEqual(1400);
      expect(v).toBeLessThan(2000);
      expect(v % 10).not.toBe(0);
    }
  });
  it("varia entre clientes e é o mesmo para o mesmo CEP", () => {
    expect(expressShipping("01310-100")).toBe(expressShipping("01310100"));
    const set = new Set(["01310100", "20040002", "30130010", "40020000", "80010000"].map(expressShipping));
    expect(set.size).toBeGreaterThan(1);
  });
});
