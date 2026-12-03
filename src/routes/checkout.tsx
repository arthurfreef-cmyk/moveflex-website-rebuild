import { createFileRoute } from "@tanstack/react-router";
import html from "../site/checkout.html?raw";
import { htmlResponse } from "@/lib/html-page";

export const Route = createFileRoute("/checkout")({
  head: () => ({ meta: [{"title": "Finalizar compra | CureFlex"}, {"name": "description", "content": "Finalize seu pedido CureFlex com segurança, entrega e pagamento em etapas."}, {"property": "og:title", "content": "Finalizar compra | CureFlex"}, {"property": "og:description", "content": "Consulte a disponibilidade da finalização do seu pedido CureFlex."}, {"property": "og:type", "content": "website"}, {"name": "twitter:card", "content": "summary_large_image"}] }),
  server: { handlers: { GET: () => htmlResponse(html) } },
  component: () => null,
});
