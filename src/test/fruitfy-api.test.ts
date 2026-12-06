import { afterEach, describe, expect, it, vi } from "vitest";
import { createPix, orderStatus } from "@/lib/fruitfy.server";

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