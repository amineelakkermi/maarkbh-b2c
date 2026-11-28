import { Avatar } from "@/components/ui";
import { customerName, type CustomerSession } from "@/lib/b2c/session";

const PX = { sm: 28, md: 36, lg: 48, xl: 72 } as const;

/** The customer's profile picture, or their initials (the system's Avatar) when they haven't set one. */
export function CustomerAvatar({
  customer,
  size = "md",
}: {
  customer: CustomerSession;
  size?: keyof typeof PX;
}) {
  const name = customerName(customer);
  if (!customer.avatar) {
    return size === "xl" ? (
      <span
        className="flex shrink-0 items-center justify-center"
        style={{ width: PX.xl, height: PX.xl }}
      >
        <span className="origin-center scale-150">
          <Avatar name={name} size="lg" />
        </span>
      </span>
    ) : (
      <Avatar name={name} size={size} />
    );
  }
  const px = PX[size];
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a data URL held in the browser
    <img
      src={customer.avatar}
      alt={name}
      width={px}
      height={px}
      className="shrink-0 rounded-full object-cover"
      style={{ width: px, height: px }}
    />
  );
}
