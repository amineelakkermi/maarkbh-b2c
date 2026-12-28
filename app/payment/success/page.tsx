
/* Backend SuccessUrl — Moyasar returns the customer here; the hosted page's
 * own params prove nothing, so the shared flow confirms through the
 * authenticated BFF before anything is called paid. */

import { PaymentReturn } from "@/components/b2c/PaymentReturn";

export default function PaymentSuccessPage() {
  return <PaymentReturn mode="success" />;
}
