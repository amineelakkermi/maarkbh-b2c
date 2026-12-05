/* `/api/health` → backend root `/health` (outside the backend's `/api` space). */

import { forwardB2cRequest } from "../../../lib/b2c/api/forward";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  return forwardB2cRequest(request, "/health");
}
