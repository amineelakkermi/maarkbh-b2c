interface AvatarProps {
  name: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

function hashName(name: string): number {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return h;
}

const SIZE = {
  sm: "w-7 h-7 mk-caption",
  md: "w-9 h-9 mk-body-sm",
  lg: "w-12 h-12 mk-card-title",
};

// Fixed gradient pairs drawn from the official Maarkbh palette (Midnight,
// Navy, Mint, Blue, Violet — see branding/Identity/Color.pdf) instead of
// an arbitrary hue rotation, so every generated avatar still reads as
// on-brand rather than a random color.
const GRADIENTS = [
  "linear-gradient(135deg, var(--color-mk-blue-500), var(--color-mk-violet-500))",
  "linear-gradient(135deg, var(--color-mk-mint-500), var(--color-mk-blue-500))",
  "linear-gradient(135deg, var(--color-mk-violet-500), var(--color-mk-navy))",
  "linear-gradient(135deg, var(--color-mk-mint-600), var(--color-mk-violet-600))",
  "linear-gradient(135deg, var(--color-mk-blue-600), var(--color-mk-mint-500))",
  "linear-gradient(135deg, var(--color-mk-navy), var(--color-mk-violet-500))",
];

export function Avatar({ name, size = "md", className = "" }: AvatarProps) {
  const initials = name
    .split(" ")
    .map((s) => s[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const gradient = GRADIENTS[hashName(name) % GRADIENTS.length];
  return (
    <div
      className={`${SIZE[size]} rounded-full flex items-center justify-center text-white font-bold shrink-0 ${className}`}
      style={{ background: gradient }}
    >
      {initials}
    </div>
  );
}
