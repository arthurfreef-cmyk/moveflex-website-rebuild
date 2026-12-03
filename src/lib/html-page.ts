/**
 * Serves an imported page from the original MoveFlex site as-is, so its own
 * CSS and scripts (in /public) behave exactly like the original.
 */
export function htmlResponse(html: string): Response {
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
}
