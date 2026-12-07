import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

describe("inicialização do pagamento Pix", () => {
  it("intercepta o pagamento mesmo sem os campos de cupom", async () => {
    const html = readFileSync("src/site/checkout.html", "utf8");
    document.body.innerHTML = html;
    localStorage.setItem("cureknee_cart", JSON.stringify({
      pkg: "single", units: [{ tamanho: "M", lado: "Left" }], t: Date.now(),
    }));
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    Element.prototype.scrollIntoView = vi.fn();
    window.eval(readFileSync("public/config.js", "utf8"));
    window.eval(readFileSync("public/checkout.js", "utf8"));
    await new Promise((resolve) => setTimeout(resolve, 0));
    const form = document.getElementById("ck-form");
    if (!form) throw new Error("Formulário de pagamento ausente");
    expect(document.getElementById("ck-pagar")).not.toBeDisabled();
    const event = new Event("submit", { bubbles: true, cancelable: true });
    form.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(document.getElementById("f-nome")?.getAttribute("aria-invalid")).toBe("true");
    vi.restoreAllMocks();
    localStorage.clear();
  });
});