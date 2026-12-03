import { createFileRoute } from "@tanstack/react-router";
import html from "../site/minha-conta.html?raw";
import { htmlResponse } from "@/lib/html-page";

export const Route = createFileRoute("/minha-conta")({
  server: { handlers: { GET: () => htmlResponse(html) } },
  component: () => null,
});
