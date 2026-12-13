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
    const params = new URLSearchParams(window.location.search);
    const raw = params.get("valor");
    const pedido = params.get("pedido");

    // Valor informado pelo cálculo logístico tem prioridade.
    if (raw) {
      const parsed = Number(raw.replace(",", "."));
      if (Number.isFinite(parsed) && parsed >= 8 && parsed <= 10) {
        setValor(parsed.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }));
        return;
      }
    }

    // Sem valor logístico real informado, não inventa nem estima uma cobrança.
    void pedido;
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
              <p className="mt-2 text-3xl font-extrabold tabular-nums text-[#173b35]">{valor ?? "Valor não informado"}</p>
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

            <button
              type="button"
              disabled
              className="w-full cursor-not-allowed rounded-xl bg-[#173b35] px-5 py-4 text-center text-sm font-extrabold text-white opacity-60"
              title="A integração da cobrança será configurada em uma etapa posterior."
            >
              REGULARIZAR FRETE E LIBERAR ENVIO
            </button>
            <p className="text-center text-xs leading-5 text-slate-500">
              O pagamento complementar ainda não está habilitado nesta página. Nenhum valor será cobrado sem sua confirmação.
            </p>
          </div>
        </section>
        <footer className="mt-6 text-center text-xs text-slate-500">CureFlex · Atendimento ao cliente</footer>
      </div>
    </main>
  );
}
