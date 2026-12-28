
/* Legacy payment return entry — same confirm flow as the backend-provided
 * SuccessUrl (/payment/success); kept so earlier links still work. */

import { PaymentReturn } from "@/components/b2c/PaymentReturn";

export default function PaymentPage() {
  return <PaymentReturn mode="success" />;
}
