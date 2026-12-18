import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

describe("pixel UTMify fornecido", () => {
  it("instala só o novo pixel e preserva o script de UTMs sem duplicar", () => {
    const source = readFileSync("public/tracking.js", "utf8");
    const testDocument = document.implementation.createHTMLDocument("Teste");
    const testWindow = { location: { protocol: "https:" }, CureKneePixel: {} };
    const context = { window: testWindow, document: testDocument };

    runInNewContext(source, context);
    runInNewContext(source, context);

    expect(testWindow).toHaveProperty("pixelId", "6b25a022da06af7402534793");
    expect(source).not.toContain("6b14ae5832b6590095628129");
    const pixels = testDocument.querySelectorAll('script[src="https://cdn.utmify.com.br/scripts/pixel/pixel.js"]');
    expect(pixels).toHaveLength(1);
    expect(pixels[0]).toHaveProperty("async", true);
    expect(pixels[0]).toHaveProperty("defer", true);
    const utms = testDocument.querySelectorAll('script[src="https://cdn.utmify.com.br/scripts/utms/latest.js"]');
    expect(utms).toHaveLength(1);
    expect(utms[0]?.hasAttribute("data-utmify-prevent-xcod-sck")).toBe(true);
    expect(utms[0]?.hasAttribute("data-utmify-prevent-subids")).toBe(true);
  });
});