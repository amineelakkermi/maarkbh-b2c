
/* Dedicated /api/b2c/payments route — shadows the [...path] catch-all so the
 * create payload is validated and rebuilt before forwarding
 * (lib/b2c/api/payments-forward.ts). GET has no handler: the collection is
 * not a documented read — Next answers 405 on its own. */

import { createPayment } from "../../../../lib/b2c/api/payments-forward";

export const dynamic = "force-dynamic";

export const POST = (request: Request) => createPayment(request);
