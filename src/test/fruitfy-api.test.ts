import { afterEach, describe, expect, it, vi } from "vitest";
import { createExtraPix, createPix, extraShippingAmount, orderStatus } from "@/lib/fruitfy.server";

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("endereços da API Fruitfy", () => {
  it("gera Pix e consulta o pedido no prefixo /api", async () => {
    vi.stubEnv("FRUITFY_API_TOKEN", "test-token");
    vi.stubEnv("FRUITFY_STORE_ID", "test-store");
    vi.stubEnv("FRUITFY_PRODUCT_ID", "test-product");
    const fetchMock = vi.fn().mockResolvedValueOnce(Response.json({ data: {
      order_id: "order-123", pix: { code: "000201-test", qr_code_base64: btoa('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"/>') },
    } }, { status: 201 })).mockResolvedValueOnce(Response.json({ data: { status: "pending" } }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await createPix({ pacote: "single", cliente: {
      nome: "Comprador Teste", email: "teste@example.com", celular: "11987654321", cpf: "00000000000",
    } });
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("Pix não gerado");
    expect(result.pix.qrMime).toBe("image/svg+xml");
    expect(fetchMock.mock.calls[0]?.[0]).toBe("https://api.fruitfy.io/api/pix/charge");
    await orderStatus("order-123");
    expect(fetchMock.mock.calls[1]?.[0]).toBe("https://api.fruitfy.io/api/order/order-123");
  });
});

describe("valor e cobrança da regularização de frete", () => {
  const cliente = { nome: "Comprador Teste", email: "teste@example.com", celular: "11987654321", cpf: "00000000000" };

  it("mantém cada valor entre R$ 8,01 e R$ 9,99, com centavos quebrados e estável no mesmo pedido", () => {
    for (const pedido of ["pedido-a", "pedido-b", "pedido-c", "pedido-d"]) {
      const valor = extraShippingAmount(pedido);
      expect(valor).toBeGreaterThanOrEqual(801);
      expect(valor).toBeLessThanOrEqual(999);
      expect(valor % 100).not.toBe(0);
      expect(valor % 10).not.toBe(0);
      expect(extraShippingAmount(pedido)).toBe(valor);
    }
  });

  it("varia o valor entre pedidos diferentes", () => {
    const valores = ["pedido-a", "pedido-b", "pedido-c", "pedido-d"].map(extraShippingAmount);
    expect(new Set(valores).size).toBeGreaterThan(1);
  });

  it("confirma o pedido principal e recalcula o valor no servidor ao gerar o Pix complementar", async () => {
    vi.stubEnv("FRUITFY_API_TOKEN", "test-token");
    vi.stubEnv("FRUITFY_STORE_ID", "test-store");
    vi.stubEnv("FRUITFY_PRODUCT_ID", "test-product");
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({ data: { status: "paid" } }))
      .mockResolvedValueOnce(Response.json({ data: { order_id: "extra-123", pix: { code: "000201-extra", qr_code_base64: "" } } }, { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await createExtraPix({ pedido: "pedido-principal", cliente });
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("Pix complementar não gerado");
    const esperado = extraShippingAmount("pedido-principal");
    expect(result.total).toBe(esperado);
    expect(fetchMock.mock.calls[0]?.[0]).toBe("https://api.fruitfy.io/api/order/pedido-principal");
    const cobranca = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body)) as { amount: number; items: Array<{ id: string; value: number }> };
    expect(cobranca.amount).toBe(esperado);
    expect(cobranca.items[0]?.id).toBe("test-product");
    expect(cobranca.items[0]?.value).toBe(esperado);
  });

  it("não gera cobrança complementar enquanto o pagamento principal estiver pendente", async () => {
    vi.stubEnv("FRUITFY_API_TOKEN", "test-token");
    vi.stubEnv("FRUITFY_STORE_ID", "test-store");
    vi.stubEnv("FRUITFY_PRODUCT_ID", "test-product");
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ data: { status: "pending" } }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await createExtraPix({ pedido: "pedido-principal", cliente });
    expect(result).toEqual({ ok: false, status: 409, mensagem: "O pagamento principal ainda não foi confirmado." });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
