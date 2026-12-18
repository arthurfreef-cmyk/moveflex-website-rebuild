import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

export const Route = createFileRoute("/regularizar-frete")({
  head: () => ({
    meta: [
      { title: "Regularização de envio | CureFlex" },
      { name: "description", content: "Consulte o valor complementar de logística do seu pedido CureFlex." },
      { property: "og:title", content: "Regularização de envio | CureFlex" },
      { property: "og:description", content: "Consulte o valor complementar de logística do seu pedido CureFlex." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RegularizarFretePage,
});

function RegularizarFretePage() {
  const [centavos, setCentavos] = useState<number | null>(null);
  const [pedidoPrincipal, setPedidoPrincipal] = useState("");
  const [carregandoValor, setCarregandoValor] = useState(true);
  const [pix, setPix] = useState<{ pedido: string; copia: string; img: string } | null>(null);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [pago, setPago] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const valor = centavos === null ? null : (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  useEffect(() => {
    if (!pix || pago) return;
    const t = setInterval(async () => {
      try {
        const r = await fetch(`/api/pedidos/${encodeURIComponent(pix.pedido)}/status`);
        const d = (await r.json()) as { status?: string };
        if (d.status === "pago") setPago(true);
      } catch { /* tenta de novo */ }
    }, 4000);
    return () => clearInterval(t);
  }, [pix, pago]);

  async function gerar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!centavos || !pedidoPrincipal) return;
    const f = new FormData(e.currentTarget);
    const so = (k: string) => String(f.get(k) || "").replace(/\D/g, "");
    setErro(""); setEnviando(true);
    try {
      const r = await fetch("/api/regularizar", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pedido: pedidoPrincipal, cliente: { nome: String(f.get("nome") || "").trim(), email: String(f.get("email") || "").trim(), celular: so("celular"), cpf: so("cpf") } }),
      });
      const d = (await r.json()) as {
        ok?: boolean;
        mensagem?: string;
        pedido?: string;
        pix?: { copiaECola?: string; qrBase64?: string; qrMime?: string };
      };
      const resPix = d.pix;
      if (!r.ok || !d.ok || !d.pedido || !resPix?.copiaECola) {
        setErro(d.mensagem || "Confira seus dados e tente de novo.");
        return;
      }
      const qrBase64 = resPix.qrBase64 ?? "";
      setPix({ pedido: d.pedido, copia: resPix.copiaECola, img: qrBase64 ? `data:${resPix.qrMime ?? "image/png"};base64,${qrBase64}` : "" });
    } catch { setErro("Falha de conexão. Tente novamente."); } finally { setEnviando(false); }
  }

  useEffect(() => {
    const controller = new AbortController();
    const pedido = new URLSearchParams(window.location.search).get("pedido") ?? "";
    if (!pedido) {
      setCarregandoValor(false);
      setErro("Pedido principal não identificado. Conclua o pagamento do pedido para continuar.");
      return () => controller.abort();
    }
    setPedidoPrincipal(pedido);

    async function carregarValor() {
      try {
        const r = await fetch(`/api/regularizar/valor?pedido=${encodeURIComponent(pedido)}`, { signal: controller.signal });
        const d = (await r.json()) as { valor?: number; mensagem?: string };
        if (!r.ok || typeof d.valor !== "number") throw new Error(d.mensagem || "Não foi possível calcular o valor. Tente novamente.");
        setCentavos(d.valor);
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return;
        setErro(e instanceof Error ? e.message : "Não foi possível calcular o valor. Tente novamente.");
      } finally {
        if (!controller.signal.aborted) setCarregandoValor(false);
      }
    }
    void carregarValor();
    return () => controller.abort();
  }, []);

  return (
    <main className="min-h-screen bg-[#f4f6f8] px-4 py-8 text-[#172033] sm:py-14">
      <div className="mx-auto max-w-xl">
        <header className="mb-7 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#173b35] text-xl font-black text-white">C</div>
          <p className="text-sm font-bold tracking-[0.18em] text-[#173b35]">CURE FLEX</p>
        </header>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="bg-[#fff7ed] px-6 py-5 sm:px-8">
            <p className="text-xs font-extrabold tracking-[0.16em] text-[#b45309]">ATUALIZAÇÃO DO PEDIDO</p>
            <h1 className="mt-2 text-2xl font-extrabold leading-tight sm:text-3xl">Regularização de frete</h1>
            <p className="mt-3 text-sm leading-6 text-slate-700">
              Identificamos uma divergência no valor do frete associado ao seu pedido.
              Para dar continuidade ao processo de envio, é necessário regularizar o valor complementar informado abaixo.
            </p>
          </div>

          <div className="space-y-6 px-6 py-6 sm:px-8 sm:py-8">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">REGULARIZAÇÃO DO FRETE</p>
              <p role="status" aria-live="polite" className="mt-2 text-3xl font-extrabold tabular-nums text-[#173b35]">{valor ?? (carregandoValor ? "Calculando valor…" : "Valor indisponível")}</p>
            </div>

            <div>
              <h2 className="text-base font-bold">POR QUE ESSA REGULARIZAÇÃO É NECESSÁRIA?</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Durante a conferência logística, foi identificada uma diferença no custo de processamento e envio do pedido.
                A regularização desse valor é necessária para que a expedição possa ser autorizada.
              </p>
            </div>

            <div>
              <h2 className="text-base font-bold">COMO LIBERAR SEU ENVIO?</h2>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm leading-6 text-slate-600">
                <li>Confira o valor complementar apresentado.</li>
                <li>Realize o pagamento pelo meio disponibilizado.</li>
                <li>Após a confirmação, a regularização será registrada e o pedido poderá seguir para a próxima etapa de expedição.</li>
              </ol>
            </div>

            <p className="text-sm font-bold leading-6 text-slate-700">
              IMPORTANTE: A liberação do envio depende da confirmação do pagamento do valor complementar.
            </p>
            <p className="text-center text-sm font-bold leading-6 text-[#173b35]">
              Regularize o valor e dê continuidade ao envio do seu pedido.
            </p>

            {pago ? (
              <p className="rounded-xl bg-green-50 p-4 text-center text-sm font-bold text-green-800">Pagamento confirmado. Obrigado!</p>
            ) : pix ? (
              <div className="space-y-3 text-center">
                {pix.img && <img src={pix.img} alt="QR Code Pix" width={220} height={220} className="mx-auto" />}
                <code className="block break-all rounded-lg bg-slate-100 p-3 text-xs">{pix.copia}</code>
                <button type="button" onClick={() => { void navigator.clipboard.writeText(pix.copia); setCopiado(true); }} className="w-full rounded-xl bg-[#173b35] px-5 py-4 text-sm font-extrabold text-white">{copiado ? "CÓDIGO COPIADO" : "COPIAR CÓDIGO PIX"}</button>
                <p className="text-xs text-slate-500">Aguardando pagamento…</p>
              </div>
            ) : (
              <form onSubmit={gerar} className="space-y-3">
                <input name="nome" aria-label="Nome completo" required minLength={3} placeholder="Nome completo" autoComplete="name" className="w-full rounded-lg border border-slate-300 px-3 py-3 text-sm" />
                <input name="email" aria-label="E-mail" type="email" required placeholder="E-mail" autoComplete="email" className="w-full rounded-lg border border-slate-300 px-3 py-3 text-sm" />
                <input name="celular" aria-label="Celular (WhatsApp)" type="tel" required placeholder="Celular (WhatsApp)" autoComplete="tel" className="w-full rounded-lg border border-slate-300 px-3 py-3 text-sm" />
                <input name="cpf" aria-label="CPF" inputMode="numeric" required placeholder="CPF" className="w-full rounded-lg border border-slate-300 px-3 py-3 text-sm" />
                {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
                <button type="submit" disabled={!centavos || !pedidoPrincipal || enviando} className="w-full rounded-xl bg-[#173b35] px-5 py-4 text-center text-sm font-extrabold text-white disabled:opacity-60">
                  {enviando ? "GERANDO PIX…" : "REGULARIZAR FRETE E LIBERAR ENVIO"}
                </button>
              </form>
            )}
          </div>
        </section>
        <footer className="mt-6 text-center text-xs text-slate-500">CureFlex · Atendimento ao cliente</footer>
      </div>
    </main>
  );
}
