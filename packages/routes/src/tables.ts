import { formatMxnPrice } from "./sale-status";

/** Ticket tier kinds: one ticket per person, or one per table (TBL-001). */
export const TIER_KINDS = ["general", "table"] as const;
export type TierKind = (typeof TIER_KINDS)[number];

export type TierShape = { kind?: string | null; seats?: number | null; minimumSpend?: number | null };

export function isTableTier(tier: TierShape): boolean {
  return tier.kind === "table";
}

/**
 * Short line under a tier's name, e.g. "Mesa para 6 · consumo mínimo $3,000".
 * Empty for a general tier.
 */
export function tableTierDetail(tier: TierShape): string {
  if (!isTableTier(tier)) return "";
  const parts = [tier.seats ? `Mesa para ${tier.seats}` : "Mesa"];
  if (tier.minimumSpend && tier.minimumSpend > 0) {
    parts.push(`consumo mínimo ${formatMxnPrice(tier.minimumSpend)}`);
  }
  return parts.join(" · ");
}
