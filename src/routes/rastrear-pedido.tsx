import { createFileRoute } from "@tanstack/react-router";
import html from "../site/rastrear-pedido.html?raw";
import { htmlResponse } from "@/lib/html-page";

export const Route = createFileRoute("/rastrear-pedido")({
  server: { handlers: { GET: () => htmlResponse(html) } },
  component: () => null,
});
