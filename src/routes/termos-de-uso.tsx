import { createFileRoute } from "@tanstack/react-router";
import html from "../site/termos-de-uso.html?raw";
import { htmlResponse } from "@/lib/html-page";

export const Route = createFileRoute("/termos-de-uso")({
  head: () => ({ meta: [{"title": "Termos de Uso e Condições de Compra | CureFlex"}, {"name": "description", "content": "Consulte as condições de uso do site CureFlex, informações sobre pedidos, preços, entrega, garantia, atendimento e direitos do consumidor."}, {"property": "og:title", "content": "Termos de Uso e Condições de Compra | CureFlex"}, {"property": "og:description", "content": "Consulte as condições de uso do site CureFlex, informações sobre pedidos, preços, entrega, garantia, atendimento e direitos do consumidor."}, {"property": "og:type", "content": "website"}, {"name": "twitter:card", "content": "summary_large_image"}] }),
  server: { handlers: { GET: () => htmlResponse(html) } },
  component: () => null,
});
