import { createFileRoute } from "@tanstack/react-router";
import html from "../site/checkout.html?raw";
import { htmlResponse } from "@/lib/html-page";

export const Route = createFileRoute("/checkout")({
  server: { handlers: { GET: () => htmlResponse(html) } },
  component: () => null,
});
