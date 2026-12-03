import { createFileRoute } from "@tanstack/react-router";
import html from "../site/checkout.html?raw";
import { htmlResponse } from "@/lib/html-page";

export const Route = createFileRoute("/checkout")({
  head: () => ({ meta: [{"title": "Finalização temporariamente indisponível | CureFlex"}, {"name": "description", "content": "Consulte a disponibilidade da finalização do seu pedido CureFlex."}, {"property": "og:title", "content": "Finalização temporariamente indisponível | CureFlex"}, {"property": "og:description", "content": "Consulte a disponibilidade da finalização do seu pedido CureFlex."}, {"property": "og:type", "content": "website"}, {"name": "twitter:card", "content": "summary_large_image"}] }),
  server: { handlers: { GET: () => htmlResponse(html) } },
  component: () => null,
});
