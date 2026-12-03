import { createFileRoute } from "@tanstack/react-router";
import html from "../site/termos-de-uso.html?raw";
import { htmlResponse } from "@/lib/html-page";

export const Route = createFileRoute("/termos-de-uso")({
  server: { handlers: { GET: () => htmlResponse(html) } },
  component: () => null,
});
