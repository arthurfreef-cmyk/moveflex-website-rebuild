import { createFileRoute } from "@tanstack/react-router";
import { createPix, orderSchema, orderStatus } from "@/lib/fruitfy.server";

const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

/** Checkout: frete grátis, sem cupons, pagamento Pix via Fruitfy. */
async function handle({ request, params }: { request: Request; params: { _splat?: string } }) {
  const path = "/" + (params._splat || "");
  try {
    if (request.method === "POST" && path === "/frete")
      return json({ opcoes: [{ id: "gratis", nome: "Frete grátis", preco: 0 }] });
    if (request.method === "POST" && path === "/cupom") return json({ ok: false, mensagem: "Cupom inválido." });
    if (request.method === "POST" && path === "/pedidos") {
      const parsed = orderSchema.safeParse(await request.json().catch(() => null));
      if (!parsed.success) return json({ mensagem: "Confira seus dados e tente de novo." }, 400);
      const r = await createPix(parsed.data);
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
