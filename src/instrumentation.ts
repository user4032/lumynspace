import type { Instrumentation } from "next"

export const onRequestError: Instrumentation.onRequestError = (error, request, context) => {
  const digest = error && typeof error === "object" && "digest" in error ? String(error.digest).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 100) : undefined
  // Route templates identify failures without recording user URLs, messages, tokens or cookies.
  console.error(JSON.stringify({ event: "request_error", route: context.routePath, kind: context.routeType, method: request.method, digest, release: process.env.LUMYN_RELEASE ?? "development" }))
}
