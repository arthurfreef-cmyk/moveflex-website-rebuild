import { createFileRoute } from "@tanstack/react-router";

/**
 * Forwards checkout calls (/api/*) to the existing MoveFlex order/payment server,
 * which holds the private payment credentials. Nothing secret lives in this app.
 */
const ORIGIN = "https://joelheira.usemoveflex.com";
const FORWARD_HEADERS = ["content-type", "accept", "user-agent", "accept-language"];

async function forward({ request, params }: { request: Request; params: { _splat?: string } }) {
  const url = new URL(request.url);
  const target = `${ORIGIN}/api/${params._splat ?? ""}${url.search}`;
  const headers = new Headers();
  for (const h of FORWARD_HEADERS) {
    const v = request.headers.get(h);
    if (v) headers.set(h, v);
  }
  const ip = request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for");
  if (ip) headers.set("x-forwarded-for", ip);
  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  try {
    const res = await fetch(target, {
      method: request.method,
      headers,
      ...(hasBody ? { body: await request.text() } : {}),
    });
    return new Response(res.body, {
      status: res.status,
      headers: {
        "Content-Type": res.headers.get("content-type") ?? "application/json",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return Response.json({ erro: "Serviço temporariamente indisponível." }, { status: 502 });
  }
}

export const Route = createFileRoute("/api/$")({
  server: { handlers: { GET: forward, POST: forward, PUT: forward, PATCH: forward, DELETE: forward } },
});
