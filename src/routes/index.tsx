import { createFileRoute } from "@tanstack/react-router";
import html from "../site/index.html?raw";
import { htmlResponse } from "@/lib/html-page";

// The full CureKnee landing page is served verbatim from src/site/index.html.
export const Route = createFileRoute("/")({
  head: () => ({ meta: [{"title": "CureKnee | Joelheira CureKnee de Compressão Ajustável"}, {"name": "description", "content": "CureKnee: joelheira de compressão ajustável, confortável e antiderrapante para o dia a dia. A partir de R$ 47, com frete grátis para todo o Brasil e garantia de 90 dias., confortável e antiderrapante para o dia a dia. A partir de R$ 47, com frete grátis para todo o Brasil e garantia de 90 dias."}, {"property": "og:title", "content": "CureKnee | Joelheira CureKnee de Compressão Ajustável"}, {"property": "og:description", "content": "CureKnee: joelheira de compressão ajustável, confortável e antiderrapante para o dia a dia. A partir de R$ 47, com frete grátis para todo o Brasil e garantia de 90 dias., confortável e antiderrapante para o dia a dia. A partir de R$ 47, com frete grátis para todo o Brasil e garantia de 90 dias."}, {"property": "og:type", "content": "website"}, {"name": "twitter:card", "content": "summary_large_image"}] }),
  server: { handlers: { GET: () => htmlResponse(html) } },
  component: () => null,
});
