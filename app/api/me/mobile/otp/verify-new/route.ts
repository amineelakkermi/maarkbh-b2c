/* Dedicated POST /api/me/mobile/otp/verify-new — shadows the [...path]
 * catch-all at this path because the response must be intercepted: the new
 * token pair replaces the stored session; only safe fields reach the browser.
 * Logic lives in lib/b2c/auth/mobile-verify-new.ts (keeps this file to valid
 * Next.js route exports only). */

import { verifyMobileOtpNewIntercept } from "../../../../../../lib/b2c/auth/mobile-verify-new";

export const dynamic = "force-dynamic";

const handler = (request: Request) => verifyMobileOtpNewIntercept(request);

export { handler as POST };
