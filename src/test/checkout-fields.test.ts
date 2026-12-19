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

async function abrirCheckout(): Promise<void> {
  document.body.innerHTML = checkoutHtml;
  localStorage.setItem("cureknee_cart", JSON.stringify({
    pkg: "single",
    units: [{ tamanho: "M", lado: "Left" }],
    t: Date.now(),
  }));
  Element.prototype.scrollIntoView = vi.fn();
  window.eval(configJs);
  window.eval(checkoutJs);
  await new Promise((resolve) => setTimeout(resolve, 0));
}

function preencher(id: string, valor: string): HTMLInputElement {
  const campo = document.getElementById(id);
  if (!(campo instanceof HTMLInputElement)) throw new Error(`Campo ausente: ${id}`);
  campo.value = valor;
  campo.dispatchEvent(new Event("input", { bubbles: true }));
  return campo;
}

describe("campos do checkout", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn(async () => respostaJson({ opcoes: [{ id: "expresso", preco: 1573 }] })));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
    sessionStorage.clear();
    document.body.innerHTML = "";
  });

  it("aceita um nome sem sobrenome, como a API de cobrança aceita", async () => {
    await abrirCheckout();
    preencher("f-nome", "Maria");
    preencher("f-email", "maria@example.com");
    preencher("f-celular", "(11) 99999-8888");
    preencher("f-cpf", "529.982.247-25");

    const form = document.getElementById("ck-form");
    if (!form) throw new Error("Formulário ausente");
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));

    expect(document.getElementById("f-nome")).toHaveAttribute("aria-invalid", "false");
    expect(document.getElementById("e-f-nome")).toHaveTextContent("");
    expect(document.getElementById("f-cep")).toHaveAttribute("aria-invalid", "true");
    expect(fetch).not.toHaveBeenCalledWith("/api/pedidos", expect.anything());
  });

  it("remove o +55 do preenchimento automático sem apagar o final do celular", async () => {
    await abrirCheckout();
    const celular = preencher("f-celular", "+55 (11) 99999-8888");

    expect(celular.value).toBe("(11) 99999-8888");
    celular.dispatchEvent(new Event("blur", { bubbles: true }));
    expect(document.getElementById("e-f-celular")).toHaveTextContent("");
  });

  it("mostra número e complemento quando o CEP não é localizado", async () => {
    const consulta = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("viacep.com.br")) return respostaJson({ erro: true });
      if (url.includes("brasilapi.com.br")) return respostaJson({ message: "não encontrado" }, 404);
      return respostaJson({ opcoes: [{ id: "expresso", preco: 1573 }] });
    });
    vi.stubGlobal("fetch", consulta);
    await abrirCheckout();

    preencher("f-cep", "99999-999");

    await vi.waitFor(() => {
      expect(document.getElementById("st-cep")).toHaveTextContent("Não localizamos este CEP");
    });
    expect(document.querySelector(".ea-num")).not.toHaveAttribute("hidden");
    expect(document.querySelector(".ea-comp")).not.toHaveAttribute("hidden");
    expect(document.querySelector(".ea-rua")).not.toHaveAttribute("hidden");
  });

  it("não tira o foco de outro campo quando a consulta do CEP termina", async () => {
    let concluir: ((valor: Response) => void) | undefined;
    vi.stubGlobal("fetch", vi.fn((input: RequestInfo | URL) => {
      if (String(input).includes("viacep.com.br")) return new Promise<Response>((resolve) => { concluir = resolve; });
      return Promise.resolve(respostaJson({ opcoes: [{ id: "expresso", preco: 1573 }] }));
    }));
    await abrirCheckout();
    preencher("f-cep", "01310100");
    const email = preencher("f-email", "maria@example.com");
    email.focus();
    if (!concluir) throw new Error("Consulta não iniciada");
    concluir(respostaJson({ logradouro: "Rua das Flores", bairro: "Centro", localidade: "São Paulo", uf: "SP" }));
    await vi.waitFor(() => expect(document.getElementById("st-cep")).toHaveTextContent("Endereço preenchido"));
    expect(document.activeElement).toBe(email);
  });

  it("permite repetir uma consulta que falhou ao sair do campo CEP", async () => {
    const consulta = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).includes("viacep.com.br") || String(input).includes("brasilapi.com.br")) throw new Error("offline");
      return respostaJson({ opcoes: [{ id: "expresso", preco: 1573 }] });
    });
    vi.stubGlobal("fetch", consulta);
    await abrirCheckout();
    const cep = preencher("f-cep", "01310100");
    await vi.waitFor(() => expect(document.getElementById("st-cep")).toHaveTextContent("Não foi possível consultar"));
    consulta.mockImplementation(async () => respostaJson({ logradouro: "Rua das Flores", bairro: "Centro", localidade: "São Paulo", uf: "SP", opcoes: [{ id: "expresso", preco: 1573 }] }));
    cep.dispatchEvent(new Event("blur"));
    await vi.waitFor(() => expect(document.getElementById("st-cep")).toHaveTextContent("Endereço preenchido"));
  });
});
