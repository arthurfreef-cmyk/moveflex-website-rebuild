import { createFileRoute } from "@tanstack/react-router";
import html from "../site/politica-de-envio.html?raw";
import { htmlResponse } from "@/lib/html-page";

export const Route = createFileRoute("/politica-de-envio")({
  head: () => ({ meta: [{"title": "Política de Envio e Entrega | CureFlex"}, {"name": "description", "content": "Saiba como funcionam o processamento, os prazos de entrega, o rastreamento e o atendimento para pedidos CureFlex."}, {"property": "og:title", "content": "Política de Envio e Entrega | CureFlex"}, {"property": "og:description", "content": "Saiba como funcionam o processamento, os prazos de entrega, o rastreamento e o atendimento para pedidos CureFlex."}, {"property": "og:type", "content": "website"}, {"name": "twitter:card", "content": "summary_large_image"}] }),
  server: { handlers: { GET: () => htmlResponse(html) } },
  component: () => null,
});
