
/* Payments BFF (Phase 1) — the route logic behind /api/b2c/payments[/{id}].
 * Both entries validate their input before the shared forwarder runs: the
 * create body must be exactly `{ bookingRequestId }` (a positive integer) and
 * the detail path a bare integer — the forwarded payload is rebuilt, so no
 * amount/currency/customer/status/gateway field can ever reach the backend.
 */

import { forwardB2cRequest } from "./forward";

/** Consistent `{ error, code }` rejection — same shape the client parses. */
const jsonError = (error: string, code: string, status: number): Response =>
  Response.json({ error, code }, { status });

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** POST /api/b2c/payments — validates `{ bookingRequestId }`, then forwards a
 *  rebuilt body through the standard pipeline (Bearer comes from the session). */
export async function createPayment(
  request: Request,
  fetchImpl?: typeof fetch,
): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(
      "Expected a JSON object body",
      "B2C.Payments.InvalidBody",
      400,
    );
  }
  const id = isRecord(body) ? body.bookingRequestId : undefined;
  if (
    !isRecord(body) ||
    Object.keys(body).length !== 1 ||
    typeof id !== "number" ||
    !Number.isInteger(id) ||
    id < 1
  ) {
    return jsonError(
      "bookingRequestId must be the only field — a positive integer",
      "B2C.Payments.InvalidBookingRequestId",
      400,
    );
  }

  /* Rebuild the request: only the documented field, never the caller's bytes.
   *  The cookie header survives — the forwarder needs it to resolve the
   *  customer session and attach Bearer. */
  const headers = new Headers(request.headers);
  headers.delete("content-length");
  headers.set("content-type", "application/json");
  const clean = new Request(request.url, {
    method: "POST",
    headers,
    body: JSON.stringify({ bookingRequestId: id }),
  });
  return forwardB2cRequest(clean, undefined, fetchImpl);
}

/** POST /api/b2c/payments/{id}/confirm — the route param must be a positive
 *  integer; the call carries no body (the backend re-reads the invoice). */
export async function confirmPayment(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
  fetchImpl?: typeof fetch,
): Promise<Response> {
  const { id } = await ctx.params;
  if (!/^\d+$/.test(id) || Number(id) < 1) {
    return jsonError(
      "Payment id must be a positive integer",
      "B2C.Payments.InvalidPaymentId",
      400,
    );
  }
  return forwardB2cRequest(request, undefined, fetchImpl);
}

/** GET /api/b2c/payments/{id} — the route param must be a positive integer
 *  before the request is forwarded. */
export async function getPayment(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
  fetchImpl?: typeof fetch,
): Promise<Response> {
  const { id } = await ctx.params;
  if (!/^\d+$/.test(id) || Number(id) < 1) {
    return jsonError(
      "Payment id must be a positive integer",
      "B2C.Payments.InvalidPaymentId",
      400,
    );
  }
  return forwardB2cRequest(request, undefined, fetchImpl);
}
