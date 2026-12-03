import { createFileRoute } from "@tanstack/react-router";
import html from "../site/fale-conosco.html?raw";
import { htmlResponse } from "@/lib/html-page";

export const Route = createFileRoute("/fale-conosco")({
  server: { handlers: { GET: () => htmlResponse(html) } },
  component: () => null,
});
