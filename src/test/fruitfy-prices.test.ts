import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PACKAGE_PRICES } from "@/lib/fruitfy.server";

describe("preços do Pix", () => {
  it("o servidor cobra o mesmo preço exibido no checkout para cada kit", () => {
    const cfg = readFileSync("public/config.js", "utf8");
    const re = /id: '(\w+)'.*?price: (\d+(?:\.\d+)?)/g;
    const shown: Record<string, number> = {};
    for (const m of cfg.matchAll(re)) shown[m[1]!] = Math.round(Number(m[2]) * 100);
    expect(shown).toEqual(PACKAGE_PRICES);
  });
});
