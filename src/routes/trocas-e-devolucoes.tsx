import { createFileRoute } from "@tanstack/react-router";
import html from "../site/trocas-e-devolucoes.html?raw";
import { htmlResponse } from "@/lib/html-page";

export const Route = createFileRoute("/trocas-e-devolucoes")({
  head: () => ({ meta: [{"title": "Trocas, Devoluções e Garantia de 90 Dias | CureFlex"}, {"name": "description", "content": "Conheça o direito de arrependimento, a garantia de satisfação de 90 dias e como solicitar troca ou devolução da sua Cureknee."}, {"property": "og:title", "content": "Trocas, Devoluções e Garantia de 90 Dias | CureFlex"}, {"property": "og:description", "content": "Conheça o direito de arrependimento, a garantia de satisfação de 90 dias e como solicitar troca ou devolução da sua Cureknee."}, {"property": "og:type", "content": "website"}, {"name": "twitter:card", "content": "summary_large_image"}] }),
  server: { handlers: { GET: () => htmlResponse(html) } },
  component: () => null,
});
