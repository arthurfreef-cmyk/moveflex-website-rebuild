import { createFileRoute } from "@tanstack/react-router";
import html from "../site/index.html?raw";
import { htmlResponse } from "@/lib/html-page";

// The full MoveFlex landing page is served verbatim from src/site/index.html.
export const Route = createFileRoute("/")({
  server: { handlers: { GET: () => htmlResponse(html) } },
  component: () => null,
});
