import { createFileRoute } from "@tanstack/react-router";
import html from "../site/rastrear-pedido.html?raw";
import { htmlResponse } from "@/lib/html-page";

export const Route = createFileRoute("/rastrear-pedido")({
  head: () => ({ meta: [{"title": "Rastrear Pedido CureKnee | Acompanhe sua Entrega"}, {"name": "description", "content": "Acompanhe a entrega do seu pedido CureKnee usando o código de rastreamento. Se precisar de ajuda, fale com hello@usecureknee.com."}, {"property": "og:title", "content": "Rastrear Pedido CureKnee | Acompanhe sua Entrega"}, {"property": "og:description", "content": "Acompanhe a entrega do seu pedido CureKnee usando o código de rastreamento. Se precisar de ajuda, fale com hello@usecureknee.com."}, {"property": "og:type", "content": "website"}, {"name": "twitter:card", "content": "summary_large_image"}] }),
  server: { handlers: { GET: () => htmlResponse(html) } },
  component: () => null,
});
