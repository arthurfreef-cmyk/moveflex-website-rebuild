import { createFileRoute } from "@tanstack/react-router";
import html from "../site/fale-conosco.html?raw";
import { htmlResponse } from "@/lib/html-page";

export const Route = createFileRoute("/fale-conosco")({
  head: () => ({ meta: [{"title": "Fale Conosco | Atendimento CureFlex"}, {"name": "description", "content": "Fale com a equipe CureFlex pelo e-mail hello@usemoveflex.com. Tire dúvidas sobre pedidos, tamanhos, entrega, trocas e garantia de 90 dias."}, {"property": "og:title", "content": "Fale Conosco | Atendimento CureFlex"}, {"property": "og:description", "content": "Fale com a equipe CureFlex pelo e-mail hello@usemoveflex.com. Tire dúvidas sobre pedidos, tamanhos, entrega, trocas e garantia de 90 dias."}, {"property": "og:type", "content": "website"}, {"name": "twitter:card", "content": "summary_large_image"}] }),
  server: { handlers: { GET: () => htmlResponse(html) } },
  component: () => null,
});
