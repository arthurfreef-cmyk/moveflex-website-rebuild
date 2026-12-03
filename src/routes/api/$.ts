import { createFileRoute } from "@tanstack/react-router";

/**
 * Integrações externas de checkout removidas.
 * Esta rota não encaminha requisições a provedores ou servidores de pagamento.
 */
function disabled() {
  return Response.json(
    { erro: "Integrações de checkout desativadas temporariamente." },
    { status: 410, headers: { "Cache-Control": "no-store" } }
  );
}

export const Route = createFileRoute("/api/$")({
  server: { handlers: { GET: disabled, POST: disabled, PUT: disabled, PATCH: disabled, DELETE: disabled } },
});
