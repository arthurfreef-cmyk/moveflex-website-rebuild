import { createFileRoute } from "@tanstack/react-router";
import html from "../site/politica-de-privacidade.html?raw";
import { htmlResponse } from "@/lib/html-page";

export const Route = createFileRoute("/politica-de-privacidade")({
  head: () => ({ meta: [{"title": "Política de Privacidade e Dados Pessoais | CureFlex"}, {"name": "description", "content": "Saiba como a CureFlex trata dados de atendimento e pedidos, quais são seus direitos e como entrar em contato sobre privacidade."}, {"property": "og:title", "content": "Política de Privacidade e Dados Pessoais | CureFlex"}, {"property": "og:description", "content": "Saiba como a CureFlex trata dados de atendimento e pedidos, quais são seus direitos e como entrar em contato sobre privacidade."}, {"property": "og:type", "content": "website"}, {"name": "twitter:card", "content": "summary_large_image"}] }),
  server: { handlers: { GET: () => htmlResponse(html) } },
  component: () => null,
});
