import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const checkoutHtml = readFileSync("src/site/checkout.html", "utf8");
const configJs = readFileSync("public/config.js", "utf8");
const checkoutJs = readFileSync("public/checkout.js", "utf8");

function respostaJson(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

async function abrirCheckout(pkg = "single", downsell = false): Promise<void> {
  document.body.innerHTML = checkoutHtml;
  localStorage.setItem("cureknee_cart", JSON.stringify({
    pkg, downsell,
    units: pkg === "pair" ? [{ tamanho: "M", lado: "Left" }, { tamanho: "G", lado: "Right" }] : [{ tamanho: "M", lado: "Left" }],
    t: Date.now(),
  }));
  Element.prototype.scrollIntoView = vi.fn();
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  window.eval(configJs);
  window.eval(checkoutJs);
  await new Promise((resolve) => setTimeout(resolve, 0));
}

function preencher(id: string, valor: string): void {
  const campo = document.getElementById(id);
  if (!(campo instanceof HTMLInputElement)) throw new Error(`Campo ausente: ${id}`);
  campo.value = valor;
  campo.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("fluxos de continuação do checkout", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("viacep.com.br")) {
        return respostaJson({ logradouro: "Rua das Flores", bairro: "Centro", localidade: "São Paulo", uf: "SP" });
      }
      if (url.includes("/api/frete")) return respostaJson({ opcoes: [{ id: "expresso", preco: 1573 }] });
      if (url.includes("/api/pedidos")) {
        return respostaJson({
          pedido: "pedido-teste",
          chave: "chave-teste",
          total: 4273,
          pix: { copiaECola: "00020101021226850014br.gov.bcb.pix", qrBase64: "", qrUrl: "", expiraEm: 1 },
        });
      }
      return respostaJson({ status: "pendente" });
    }));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
    sessionStorage.clear();
    document.body.innerHTML = "";
  });

  it("abre a oferta de saída e aplica o desconto ao aceitar", async () => {
    await abrirCheckout();
    document.dispatchEvent(new MouseEvent("mouseout", { clientY: -1, relatedTarget: null, bubbles: true }));

    const modal = document.getElementById("ck-exit");
    expect(modal).not.toBeNull();
    expect(modal?.hidden).toBe(false);

    const aceitar = document.getElementById("ck-exit-aceitar");
    if (!(aceitar instanceof HTMLButtonElement)) throw new Error("Botão da oferta ausente");
    aceitar.click();

    expect(document.getElementById("rs-preco")).toHaveTextContent("R$ 24,90");
    expect(modal?.hidden).toBe(true);
    const carrinho = JSON.parse(localStorage.getItem("cureknee_ck_cart") || "null") as { downsell?: boolean } | null;
    expect(carrinho?.downsell).toBe(true);
  });

  it("aplica R$ 47 ao kit 2 sem alterar suas unidades e persiste o aceite", async () => {
    await abrirCheckout("pair");
    document.dispatchEvent(new MouseEvent("mouseout", { clientY: -1, relatedTarget: null, bubbles: true }));
    const aceitar = document.getElementById("ck-exit-aceitar");
    if (!(aceitar instanceof HTMLButtonElement)) throw new Error("Oferta ausente");
    aceitar.click();
    expect(document.getElementById("rs-preco")).toHaveTextContent("R$ 47,00");
    const cart = JSON.parse(localStorage.getItem("cureknee_ck_cart") || "null") as { pkg: string; downsell: boolean; units: unknown[] };
    expect(cart.pkg).toBe("pair");
    expect(cart.downsell).toBe(true);
    expect(cart.units).toEqual([{ tamanho: "M", lado: "Left" }, { tamanho: "G", lado: "Right" }]);
  });

  it("mantém R$ 67 quando o cliente recusa a oferta do kit 2", async () => {
    await abrirCheckout("pair");
    document.dispatchEvent(new MouseEvent("mouseout", { clientY: -1, relatedTarget: null, bubbles: true }));
    const recusar = document.getElementById("ck-exit-recusar");
    if (!(recusar instanceof HTMLButtonElement)) throw new Error("Recusa ausente");
    recusar.click();
    expect(document.getElementById("rs-preco")).toHaveTextContent("R$ 67,00");
  });

  it("recupera a oferta aceita na loja sem abrir outra oferta", async () => {
    await abrirCheckout("pair", true);
    expect(document.getElementById("rs-preco")).toHaveTextContent("R$ 47,00");
    document.dispatchEvent(new MouseEvent("mouseout", { clientY: -1, relatedTarget: null, bubbles: true }));
    expect(document.getElementById("ck-exit")).toHaveAttribute("hidden");
  });

  it("volta ao formulário preenchido quando o cliente gera um novo Pix após a expiração", async () => {
    await abrirCheckout();
    preencher("f-nome", "Maria");
    preencher("f-email", "maria@example.com");
    preencher("f-celular", "11999998888");
    preencher("f-cpf", "52998224725");
    preencher("f-cep", "01310100");

    await vi.waitFor(() => {
      expect(document.getElementById("st-cep")).toHaveTextContent("Endereço preenchido automaticamente. Informe o número.");
      const expresso = document.querySelector('input[name="opcao-frete"][value="expresso"]');
      expect(expresso).toBeChecked();
    });
    preencher("f-numero", "123");

    const form = document.getElementById("ck-form");
    if (!form) throw new Error("Formulário ausente");
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));

    await vi.waitFor(() => expect(document.getElementById("ck-refazer")).not.toBeNull(), { timeout: 4000 });
    const refazer = document.getElementById("ck-refazer");
    if (!(refazer instanceof HTMLButtonElement)) throw new Error("Botão de novo Pix ausente");
    refazer.click();

    expect(document.getElementById("ck-conteudo")).not.toHaveAttribute("hidden");
    expect(document.getElementById("ck-final")).toHaveAttribute("hidden");
    expect(document.getElementById("f-nome")).toHaveValue("Maria");
  });
});
