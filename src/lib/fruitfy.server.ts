import { z } from "zod";

/** Preços em centavos, espelhando public/config.js. O servidor nunca confia no total enviado pelo navegador. */
export const PACKAGE_PRICES: Record<string, number> = { single: 2700, pair: 6700 };
export const DOWNSELL_SINGLE_PRICE = 2490;
export const DOWNSELL_PAIR_PRICE = 4700;

/**
 * Frete expresso em centavos, entre R$ 14,01 e R$ 19,99 e nunca com centavos redondos.
 * Calculado a partir do CEP, então cada cliente vê o seu valor e o servidor consegue recalcular o mesmo valor ao cobrar.
 */
export function expressShipping(cep: string): number | null {
  const d = cep.replace(/\D/g, "");
  if (d.length !== 8) return null;
  let h = 2166136261;
  for (const ch of "cureflex-frete:" + d) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const reais = 14 + (h % 6);
  const centavos = 1 + ((h >>> 8) % 99);
  const v = reais * 100 + centavos;
  return v % 10 === 0 ? v + 7 : v;
}

const FRUITFY_BASE = "https://api.fruitfy.io/api";

export const orderSchema = z.object({
  pacote: z.string(),
  downsell: z.boolean().optional(),
  total: z.number().int().optional(),
  frete: z.object({ id: z.enum(["gratis", "expresso"]) }).optional(),
  entrega: z.object({ cep: z.string() }).passthrough().optional(),
  cliente: z.object({
    nome: z.string().trim().min(3).max(120),
    email: z.string().trim().email().max(160),
    celular: z.string().regex(/^\d{10,13}$/),
    cpf: z.string().regex(/^\d{11}$/),
  }),
  atribuicao: z.record(z.string(), z.unknown()).optional(),
});

function credentials() {
  const token = process.env["FRUITFY_API_TOKEN"];
  const store = process.env["FRUITFY_STORE_ID"];
  const product = process.env["FRUITFY_PRODUCT_ID"];
  if (!token || !store || !product) throw new Error("Fruitfy credentials missing");
  return { token, store, product };
}

async function fruitfy(path: string, init: RequestInit = {}) {
  const c = credentials();
  const res = await fetch(FRUITFY_BASE + path, {
    ...init,
    headers: {
      Authorization: `Bearer ${c.token}`,
      "Store-Id": c.store,
      Accept: "application/json",
      "Content-Type": "application/json",
      // Sem User-Agent o Cloudflare da Fruitfy bloqueia a chamada (erro 1010).
      "User-Agent": "CureFlexCheckout/1.0",
    },
  });
  const body = (await res.json().catch(() => ({}))) as Record<string, any>;
  return { status: res.status, body };
}

export type PixResult =
  | { ok: true; pedido: string; chave: string; total: number; pix: { copiaECola: string; qrBase64: string; qrMime: string; expira: string | null } }
  | { ok: false; status: number; mensagem: string };

export async function createPix(input: z.infer<typeof orderSchema>): Promise<PixResult> {
  const regularProduct = PACKAGE_PRICES[input.pacote];
  const product = input.downsell === true
    ? input.pacote === "single" ? DOWNSELL_SINGLE_PRICE : input.pacote === "pair" ? DOWNSELL_PAIR_PRICE : regularProduct
    : regularProduct;
  if (!product) return { ok: false, status: 400, mensagem: "Pacote inválido." };
  let shipping = 0;
  if (input.frete?.id === "expresso") {
    const s = expressShipping(input.entrega?.cep ?? "");
    if (s === null) return { ok: false, status: 400, mensagem: "Informe um CEP válido." };
    shipping = s;
  }
  const value = product + shipping;
  if (input.total !== undefined && input.total !== value) return { ok: false, status: 409, mensagem: "Os valores foram atualizados." };
  const utm: Record<string, string> = {};
  for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]) {
    const v = input.atribuicao?.[k];
    if (typeof v === "string" && v) utm[k] = v.slice(0, 200);
  }
  const phone = input.cliente.celular.length <= 11 ? "55" + input.cliente.celular : input.cliente.celular;
  const { status, body } = await fruitfy("/pix/charge", {
    method: "POST",
    body: JSON.stringify({
      name: input.cliente.nome, email: input.cliente.email, phone, cpf: input.cliente.cpf,
      amount: value,
      items: [{ id: credentials().product, value, quantity: 1 }],
      ...(Object.keys(utm).length ? { utm } : {}),
    }),
  });
  const d = body["data"];
  if (status >= 300 || !d?.pix?.code) {
    console.error("Fruitfy pix error", status, JSON.stringify(body).slice(0, 500));
    const errs = body["errors"] as Record<string, string[]> | undefined;
    const first = errs ? Object.values(errs)[0]?.[0] : undefined;
    return { ok: false, status: status === 422 ? 422 : 502, mensagem: first || "Não foi possível gerar o Pix agora. Tente novamente." };
  }
  const qrBase64 = String(d.pix.qr_code_base64 || "").replace(/^data:image\/[^;]+;base64,/, "");
  // A Fruitfy fornece SVG em base64; identificá-lo como PNG impede sua exibição.
  const qrMime = /^(PD94bW|PHN2Z)/.test(qrBase64) ? "image/svg+xml" : "image/png";
  return { ok: true, pedido: d.order_id, chave: d.order_id, total: value, pix: { copiaECola: d.pix.code, qrBase64, qrMime, expira: d.pix.expires_at ?? null } };
}

export async function orderStatus(id: string): Promise<string> {
  if (!/^[0-9a-zA-Z-]{6,64}$/.test(id)) return "falhou";
  const { status, body } = await fruitfy(`/order/${encodeURIComponent(id)}`);
  if (status !== 200) return "pendente";
  const s = String(body["data"]?.status || "");
  if (s === "paid" || s === "approved") return "pago";
  if (s.includes("cancel")) return "cancelado";
  if (s.includes("expir")) return "expirado";
  if (s.includes("refus") || s.includes("fail")) return "recusado";
  return "pendente";
}

/**
 * Valor complementar estável por pedido, entre R$ 8,01 e R$ 9,99, sem preço redondo.
 * O navegador apenas consulta o valor; ao cobrar, o servidor recalcula a partir do pedido principal.
 */
export function extraShippingAmount(orderId: string): number {
  let h = 2166136261;
  for (const ch of "cureflex-regularizacao:" + orderId) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const value = 801 + (h % 199);
  return value % 10 === 0 ? value + 7 : value;
}

/** Cobrança complementar: exige o pedido principal pago e usa o mesmo produto do funil. */
export const extraSchema = z.object({
  pedido: z.string().regex(/^[0-9a-zA-Z-]{6,64}$/),
  cliente: orderSchema.shape.cliente,
});

export async function createExtraPix(input: z.infer<typeof extraSchema>): Promise<PixResult> {
  if (await orderStatus(input.pedido) !== "pago") {
    return { ok: false, status: 409, mensagem: "O pagamento principal ainda não foi confirmado." };
  }
  const value = extraShippingAmount(input.pedido);
  const phone = input.cliente.celular.length <= 11 ? "55" + input.cliente.celular : input.cliente.celular;
  const { status, body } = await fruitfy("/pix/charge", {
    method: "POST",
    body: JSON.stringify({
      name: input.cliente.nome, email: input.cliente.email, phone, cpf: input.cliente.cpf,
      amount: value, items: [{ id: credentials().product, value, quantity: 1 }],
    }),
  });
  const d = body["data"];
  if (status >= 300 || !d?.pix?.code) {
    console.error("Fruitfy extra pix error", status, JSON.stringify(body).slice(0, 500));
    const errs = body["errors"] as Record<string, string[]> | undefined;
    return { ok: false, status: status === 422 ? 422 : 502, mensagem: (errs ? Object.values(errs)[0]?.[0] : undefined) || "Não foi possível gerar o Pix agora." };
  }
  const qrBase64 = String(d.pix.qr_code_base64 || "").replace(/^data:image\/[^;]+;base64,/, "");
  const qrMime = /^(PD94bW|PHN2Z)/.test(qrBase64) ? "image/svg+xml" : "image/png";
  return { ok: true, pedido: d.order_id, chave: d.order_id, total: value, pix: { copiaECola: d.pix.code, qrBase64, qrMime, expira: d.pix.expires_at ?? null } };
}
