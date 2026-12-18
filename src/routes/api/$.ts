import { createFileRoute } from "@tanstack/react-router";
import { createExtraPix, extraSchema, createPix, expressShipping, extraShippingAmount, orderSchema, orderStatus } from "@/lib/fruitfy.server";

const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

/** Checkout: frete grátis ou expresso (valor por CEP), sem cupons, pagamento Pix via Fruitfy. */
async function handle({ request, params }: { request: Request; params: { _splat?: string } }) {
  const path = "/" + (params._splat || "");
  try {
    if (request.method === "POST" && path === "/frete")
    {
      const body = (await request.json().catch(() => ({}))) as { cep?: unknown };
      const preco = expressShipping(typeof body.cep === "string" ? body.cep : "");
      if (preco === null) return json({ mensagem: "CEP inválido." }, 400);
      return json({ opcoes: [{ id: "expresso", nome: "Frete expresso", preco }, { id: "gratis", nome: "Frete grátis", preco: 0 }] });
    }
    if (request.method === "POST" && path === "/cupom") return json({ ok: false, mensagem: "Cupom inválido." });
    if (request.method === "POST" && path === "/pedidos") {
      const parsed = orderSchema.safeParse(await request.json().catch(() => null));
      if (!parsed.success) return json({ mensagem: "Confira seus dados e tente de novo." }, 400);
      const r = await createPix(parsed.data);
      return r.ok ? json(r) : json({ mensagem: r.mensagem }, r.status);
    }
    if (request.method === "GET" && path === "/regularizar/valor") {
      const parsed = extraSchema.shape.pedido.safeParse(new URL(request.url).searchParams.get("pedido"));
      if (!parsed.success) return json({ mensagem: "Pedido principal não identificado." }, 400);
      if (await orderStatus(parsed.data) !== "pago") {
        return json({ mensagem: "O pagamento principal ainda não foi confirmado." }, 409);
      }
      return json({ valor: extraShippingAmount(parsed.data) });
    }
    if (request.method === "POST" && path === "/regularizar") {
      const parsed = extraSchema.safeParse(await request.json().catch(() => null));
      if (!parsed.success) return json({ mensagem: "Confira seus dados e tente de novo." }, 400);
      const r = await createExtraPix(parsed.data);
      return r.ok ? json(r) : json({ mensagem: r.mensagem }, r.status);
    }
    const m = path.match(/^\/pedidos\/([^/]+)\/status$/);
    if (request.method === "GET" && m) return json({ status: await orderStatus(decodeURIComponent(m[1]!)) });
    return json({ mensagem: "Não encontrado." }, 404);
  } catch (e) {
    console.error("checkout api error", e);
    return json({ mensagem: "Não foi possível concluir agora. Tente novamente." }, 500);
  }
}

export const Route = createFileRoute("/api/$")({
  server: { handlers: { GET: handle, POST: handle } },
});
