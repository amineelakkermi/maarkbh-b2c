
const CUSTOMER_AUTH_PATHS: RegExp[] = [
  /^\/api\/me$/i,
  /^\/api\/me\/license$/i,
  /^\/api\/me\/mobile\/otp\/(send-current|verify-current|send-new|verify-new)$/i,
  
  /^\/api\/favorites$/i,
  /^\/api\/favorites\/\d+\/\d+$/i,
  

   // Customer Requests — all endpoints require Bearer customer.
  /^\/api\/requests$/i,
  /^\/api\/requests\/\d+$/i,
  /^\/api\/requests\/\d+\/cancel$/i,
  /^\/api\/requests\/\d+\/proposal\/(accept|decline)$/i,

  // Customer Contracts — Bearer customer.
  /^\/api\/contracts$/i,
  /^\/api\/contracts\/\d+$/i,

  // Payments — Bearer customer.
  /^\/api\/b2c\/payments$/i,
  /^\/api\/b2c\/payments\/\d+$/i,
  /^\/api\/b2c\/payments\/\d+\/confirm$/i,
];

export const requiresCustomerAuth = (pathname: string): boolean =>
  CUSTOMER_AUTH_PATHS.some((re) => re.test(pathname));
