// Cancellation policies — named sets of refund tiers (refund % per
// time-to-pickup window), managed in Pricing settings and picked per
// contract, mirroring how rent policies work.

export type CancelTier = { k: string; windowEn: string; windowAr: string; refundPct: number };

// A policy is stored as thresholds: "≥ hours before pickup → refundPct".
// The last window ("under the smallest threshold") has its own `underPct`.
export type CancelThreshold = { hours: number; refundPct: number };

export type CancellationPolicy = {
  id: number;
  nameAr: string;
  nameEn: string;
  description?: string;
  thresholds: CancelThreshold[];
  underPct: number;
  source: "default" | "custom";
  active: boolean;
};

export type CancellationPolicyInput = Omit<CancellationPolicy, "id" | "source" | "active">;

export const DEFAULT_CANCELLATION_POLICY: CancellationPolicy = {
  id: 1,
  nameAr: "سياسة الإلغاء الافتراضية",
  nameEn: "Default cancellation policy",
  thresholds: [{ hours: 24, refundPct: 100 }, { hours: 2, refundPct: 50 }],
  underPct: 0,
  source: "default",
  active: true,
};

// Expands thresholds into display tiers, e.g. 24h/2h → "24h+ before pickup",
// "2 – 24h before", "Under 2h".
export function buildCancelTiers(p: Pick<CancellationPolicy, "thresholds" | "underPct">): CancelTier[] {
  const sorted = [...p.thresholds].sort((a, b) => b.hours - a.hours);
  const tiers: CancelTier[] = sorted.map((t, i) => {
    const prev = sorted[i - 1]?.hours;
    return i === 0
      ? { k: `t${i + 1}`, windowEn: `${t.hours}h+ before pickup`, windowAr: `قبل ${t.hours}س+ من التسليم`, refundPct: t.refundPct }
      : { k: `t${i + 1}`, windowEn: `${t.hours} – ${prev}h before`, windowAr: `قبل ${t.hours} – ${prev} ساعة`, refundPct: t.refundPct };
  });
  const last = sorted[sorted.length - 1]?.hours;
  tiers.push(
    last === undefined
      ? { k: "t1", windowEn: "Any time", windowAr: "في أي وقت", refundPct: p.underPct }
      : { k: `t${tiers.length + 1}`, windowEn: `Under ${last}h`, windowAr: `أقل من ${last} ساعة`, refundPct: p.underPct }
  );
  return tiers;
}

// Reads the policies saved by Pricing settings; falls back to the default
// policy (also migrating the old single-policy `cancelTiers` shape away).
export function loadCancellationPolicies(): CancellationPolicy[] {
  try {
    const raw = localStorage.getItem("mk_pricing_settings");
    if (raw) {
      const saved = JSON.parse(raw);
      if (Array.isArray(saved.cancelPolicies) && saved.cancelPolicies.length > 0) return saved.cancelPolicies;
    }
  } catch {
    // fall through to the default
  }
  return [DEFAULT_CANCELLATION_POLICY];
}
