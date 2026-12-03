/**
 * Demo entry is open in development. In production it stays OFF unless the
 * deployment explicitly opts in with CAMOON_DEMO_MODE=true — the passwordless
 * Admin/Menejer buttons must never be reachable by default on a public server.
 */
export const demoAccessEnabled = () =>
  (process.env.CAMOON_DISABLE_DEMO_ACCESS ?? process.env.SAFAR_DISABLE_DEMO_ACCESS) !== "true" &&
  (process.env.NODE_ENV !== "production" || process.env.CAMOON_DEMO_MODE === "true");

// An opaque iframe cannot send same-origin cookies. This transport is deliberately
// credentialless; do not use application cookies or enable credentialed CORS here.
export const isOpaqueFrame = (request: Request) => request.headers.get("origin") === "null";

export function previewResponse<T extends Response>(response: T): T {
  response.headers.set("Access-Control-Allow-Origin", "*");
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.append("Vary", "Origin");
  return response;
}

export function previewPreflight(request: Request, methods: readonly string[], headers: readonly string[]) {
  const method = request.headers.get("Access-Control-Request-Method");
  const requested = (request.headers.get("Access-Control-Request-Headers") ?? "").split(",").map((value) => value.trim().toLowerCase()).filter(Boolean);
  if (!isOpaqueFrame(request) || !demoAccessEnabled() || !method || !methods.includes(method) || requested.some((key) => !headers.includes(key))) return new Response(null, { status: 403 });
  const response = previewResponse(new Response(null, { status: 204 }));
  response.headers.set("Access-Control-Allow-Methods", methods.join(", "));
  response.headers.set("Access-Control-Allow-Headers", headers.join(", "));
  response.headers.set("Access-Control-Max-Age", "300");
  response.headers.append("Vary", "Access-Control-Request-Method, Access-Control-Request-Headers");
  return response;
}
