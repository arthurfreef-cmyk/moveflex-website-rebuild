import { createFileRoute } from "@tanstack/react-router";
import html from "../site/minha-conta.html?raw";
import { htmlResponse } from "@/lib/html-page";

export const Route = createFileRoute("/minha-conta")({
  head: () => ({ meta: [{"title": "Minha conta | CureFlex"}, {"name": "description", "content": "Acompanhe seus pedidos CureFlex."}, {"property": "og:title", "content": "Minha conta | CureFlex"}, {"property": "og:description", "content": "Acompanhe seus pedidos CureFlex."}, {"property": "og:type", "content": "website"}, {"name": "twitter:card", "content": "summary_large_image"}] }),
  server: { handlers: { GET: () => htmlResponse(html) } },
  component: () => null,
});
