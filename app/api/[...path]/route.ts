/* B2C API catch-all — allowlisted `/api/<path>` requests forward verbatim to
 * `${B2C_BACKEND_URL}/api/<path>`; everything else is rejected (lib/b2c/api). */

import { forwardB2cRequest } from "../../../lib/b2c/api/forward";

export const dynamic = "force-dynamic";

const handler = (request: Request) => forwardB2cRequest(request);

export {
  handler as GET,
  handler as POST,
  handler as PUT,
  handler as PATCH,
  handler as DELETE,
};
