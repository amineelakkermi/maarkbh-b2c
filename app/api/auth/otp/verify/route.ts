/* Dedicated POST /api/auth/otp/verify — shadows the [...path] catch-all at
 * this path because the response must be intercepted: tokens go to the
 * server session, only the cookie + safe fields go to the browser.
 * Logic lives in lib/b2c/auth/otp-verify.ts (keeps this file to valid
 * Next.js route exports only). */

import { verifyB2cOtp } from "../../../../../lib/b2c/auth/otp-verify";

export const dynamic = "force-dynamic";

const handler = (request: Request) => verifyB2cOtp(request);

export { handler as POST };
