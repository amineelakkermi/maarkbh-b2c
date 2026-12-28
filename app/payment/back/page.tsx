
/* Backend BackUrl — the customer left the Moyasar page without paying.
 * Nothing is confirmed or cancelled here: the pending context is kept and
 * only an explicit status check (via the success flow) can mark it paid. */

import { PaymentReturn } from "@/components/b2c/PaymentReturn";

export default function PaymentBackPage() {
  return <PaymentReturn mode="back" />;
}
