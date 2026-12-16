// Project: bboxy450 papers — https://github.com/bboxy450/papers
// Agents first: the root answers with llms.txt unless the client asks for HTML by name.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/" && !(request.headers.get("accept") || "").includes("text/html")) {
      url.pathname = "/llms.txt";
      const r = await env.ASSETS.fetch(new Request(url, request));
      const h = new Headers(r.headers);
      h.set("vary", "accept");
      return new Response(r.body, { status: r.status, headers: h });
    }
    return env.ASSETS.fetch(request);
  },
};
