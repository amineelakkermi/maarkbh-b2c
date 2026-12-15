/* Dedicated /api/me route — shadows the [...path] catch-all for this path.
 * GET/PUT delegate to the plain forwarder; DELETE is intercepted because a
 * successful delete must also end the server session + expire the cookie
 * (lib/b2c/auth/me-delete.ts). */

import { forwardB2cRequest } from "../../../lib/b2c/api/forward";
import { deleteB2cAccount } from "../../../lib/b2c/auth/me-delete";

export const dynamic = "force-dynamic";

const passthrough = (request: Request) => forwardB2cRequest(request);
const deleteMe = (request: Request) => deleteB2cAccount(request);

export {
  passthrough as GET,
  passthrough as PUT,
  deleteMe as DELETE,
};
