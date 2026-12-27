
/* Dedicated /api/b2c/payments/[id]/confirm route — shadows the [...path]
 * catch-all so the payment id is validated before forwarding
 * (lib/b2c/api/payments-forward.ts). POST only; no body is expected. */

import { confirmPayment } from "../../../../../../lib/b2c/api/payments-forward";

export const dynamic = "force-dynamic";

export { confirmPayment as POST };
