import { afterEach, describe, expect, it, vi } from "vitest";
import { createPix, expressShipping } from "@/lib/fruitfy.server";

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("Pix da oferta exclusiva do kit 2", () => {
  const cliente = { nome: "Cliente Teste", email: "teste@example.com", celular: "11999998888", cpf: "52998224725" };
  it.each([
    { pacote: "pair", downsell: true, expresso: false, valor: 4700 },
    { pacote: "pair", downsell: false, expresso: false, valor: 6700 },
    { pacote: "pair", downsell: true, expresso: true, valor: 4700 + (expressShipping("01310100") ?? 0) },
    { pacote: "single", downsell: false, expresso: false, valor: 2700 },
    { pacote: "single", downsell: true, expresso: false, valor: 2490 },
  ])("cobra o valor autorizado: $pacote, oferta $downsell, expresso $expresso", async ({ pacote, downsell, expresso, valor }) => {
    vi.stubEnv("FRUITFY_API_TOKEN", "test-token");
    vi.stubEnv("FRUITFY_STORE_ID", "test-store");
    vi.stubEnv("FRUITFY_PRODUCT_ID", "test-product");
    const request = vi.fn().mockResolvedValue(Response.json({ data: { order_id: "order-123", pix: { code: "pix-test" } } }, { status: 201 }));
    vi.stubGlobal("fetch", request);
    const result = await createPix({ pacote, downsell, cliente, total: valor, frete: { id: expresso ? "expresso" : "gratis" }, entrega: { cep: "01310100" } });
    expect(result.ok).toBe(true);
    const body = JSON.parse(String(request.mock.calls[0]?.[1]?.body)) as { amount: number; items: Array<{ id: string; value: number }> };
    expect(body.amount).toBe(valor);
    expect(body.items[0]).toMatchObject({ id: "test-product", value: valor });
  });

  it("recusa um valor adulterado antes de chamar a Fruitfy", async () => {
    const request = vi.fn(); vi.stubGlobal("fetch", request);
    expect(await createPix({ pacote: "pair", downsell: true, cliente, total: 100 })).toMatchObject({ ok: false, status: 409 });
    expect(request).not.toHaveBeenCalled();
  });
});