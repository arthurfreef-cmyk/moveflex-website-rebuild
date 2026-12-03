import { createFileRoute } from "@tanstack/react-router";
import html from "../site/trocas-e-devolucoes.html?raw";
import { htmlResponse } from "@/lib/html-page";

export const Route = createFileRoute("/trocas-e-devolucoes")({
  server: { handlers: { GET: () => htmlResponse(html) } },
  component: () => null,
});
