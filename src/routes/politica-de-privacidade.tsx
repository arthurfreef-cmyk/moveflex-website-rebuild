import { createFileRoute } from "@tanstack/react-router";
import html from "../site/politica-de-privacidade.html?raw";
import { htmlResponse } from "@/lib/html-page";

export const Route = createFileRoute("/politica-de-privacidade")({
  server: { handlers: { GET: () => htmlResponse(html) } },
  component: () => null,
});
