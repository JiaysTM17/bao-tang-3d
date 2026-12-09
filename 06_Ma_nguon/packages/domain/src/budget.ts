/**
 * Budget admission & UNKNOWN lock rules per BR30 / BT05:
 * - actual + reserved + estimated <= cap
 * - Retries never double-reserve an existing attempt; UNKNOWN keeps its reservation until reconciled.
 */
export interface BudgetAdmissionInput {
  capUsd: number;
  actualUsd: number;
  reservedUsd: number;
  estimatedRequestUsd: number;
}

export function canAdmitAiBudget(input: BudgetAdmissionInput): {
  admitted: boolean;
  utilizationRatio: number;
  remainingUsd: number;
} {
  const committed = input.actualUsd + input.reservedUsd;
  const projected = committed + input.estimatedRequestUsd;
  const remainingUsd = Math.max(0, Number((input.capUsd - committed).toFixed(8)));
  const utilizationRatio = input.capUsd <= 0 ? 1 : Number((committed / input.capUsd).toFixed(4));
  return {
    admitted: projected <= input.capUsd,
    utilizationRatio,
    remainingUsd,
  };
}

export function getBudgetAlertThreshold(utilizationRatio: number): "NORMAL" | "WARN_70" | "WARN_90" | "CAP_100" {
  if (utilizationRatio >= 1) return "CAP_100";
  if (utilizationRatio >= 0.9) return "WARN_90";
  if (utilizationRatio >= 0.7) return "WARN_70";
  return "NORMAL";
}
