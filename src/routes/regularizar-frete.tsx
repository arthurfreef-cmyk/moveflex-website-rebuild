import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/regularizar-frete")({
  head: () => ({
    meta: [
      { title: "Regularização de envio | CureFlex" },
      { name: "description", content: "Consulte o valor complementar de logística do seu pedido CureFlex." },
    ],
  }),
  component: RegularizarFretePage,
});

function RegularizarFretePage() {
  const [valor, setValor] = useState<string | null>(null);

  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get("valor");
    if (!raw) return;
    const parsed = Number(raw.replace(",", "."));
    if (Number.isFinite(parsed) && parsed >= 8 && parsed <= 10) {
      setValor(parsed.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }));
    }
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
            <h1 className="mt-2 text-2xl font-extrabold leading-tight sm:text-3xl">Valor complementar de logística</h1>
            <p className="mt-3 text-sm leading-6 text-slate-700">
              Foi identificado um custo complementar relacionado ao processamento logístico do seu pedido.
              Confira abaixo o valor informado antes de decidir se deseja realizar o pagamento adicional.
            </p>
          </div>

          <div className="space-y-6 px-6 py-6 sm:px-8 sm:py-8">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Valor complementar informado</p>
              <p className="mt-2 text-3xl font-extrabold tabular-nums text-[#173b35]">{valor ?? "Aguardando valor do pedido"}</p>
              <p className="mt-2 text-xs text-slate-500">O valor deve corresponder ao custo logístico efetivo deste pedido.</p>
            </div>

            <div>
              <h2 className="text-base font-bold">Sobre este valor</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Este valor é apresentado separadamente do pagamento principal. O pedido original permanece registrado
                como pago; qualquer cobrança complementar deve ser informada com clareza e confirmada antes do pagamento.
              </p>
            </div>

            <div className="rounded-lg bg-slate-50 p-4 text-sm leading-6 text-slate-600">
              <p><strong>Status do pedido principal:</strong> pagamento confirmado.</p>
              <p className="mt-1"><strong>Regularização adicional:</strong> depende da sua confirmação.</p>
            </div>

            <button
              type="button"
              disabled
              className="w-full cursor-not-allowed rounded-xl bg-[#173b35] px-5 py-4 text-center text-sm font-extrabold text-white opacity-60"
              title="A integração da cobrança será configurada em uma etapa posterior."
            >
              REGULARIZAR FRETE E LIBERAR ENVIO
            </button>
            <p className="text-center text-xs leading-5 text-slate-500">
              A cobrança ainda não está conectada a um meio de pagamento. Nenhum valor será cobrado nesta página.
            </p>
          </div>
        </section>
        <footer className="mt-6 text-center text-xs text-slate-500">CureFlex · Atendimento ao cliente</footer>
      </div>
    </main>
  );
}
