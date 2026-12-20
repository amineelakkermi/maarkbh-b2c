
/* Dedicated /api/b2c/payments/[id] route — shadows the [...path] catch-all so
 * the payment id is validated before forwarding
 * (lib/b2c/api/payments-forward.ts). */

import { getPayment } from "../../../../../lib/b2c/api/payments-forward";

export const dynamic = "force-dynamic";

export { getPayment as GET };
