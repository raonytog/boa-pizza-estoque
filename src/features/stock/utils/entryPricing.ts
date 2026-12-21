import { formatNumberInput, parseDecimalInput } from '@/features/shared/lib/format';

export type PriceAnchor = 'total' | 'unit';
export type PriceFieldEdited = 'quantity' | 'total' | 'unit';

export interface EntryPricingInput {
  quantityRaw: string;
  totalCostRaw: string;
  unitCostRaw: string;
  edited: PriceFieldEdited;
  anchor: PriceAnchor;
}

export interface EntryPricingResult {
  quantityRaw: string;
  totalCostRaw: string;
  unitCostRaw: string;
  anchor: PriceAnchor;
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function recalculateEntryPricing(input: EntryPricingInput): EntryPricingResult {
  const nextAnchor: PriceAnchor =
    input.edited === 'total' ? 'total' : input.edited === 'unit' ? 'unit' : input.anchor;

  const qty = parseDecimalInput(input.quantityRaw);
  const total = parseDecimalInput(input.totalCostRaw);
  const unit = parseDecimalInput(input.unitCostRaw);

  if (qty === null || qty <= 0) {
    return {
      quantityRaw: input.quantityRaw,
      totalCostRaw: input.totalCostRaw,
      unitCostRaw: input.unitCostRaw,
      anchor: nextAnchor,
    };
  }

  if (nextAnchor === 'total' && total !== null && total >= 0) {
    const computedUnit = roundTo(total / qty, 4);
    return {
      quantityRaw: input.quantityRaw,
      totalCostRaw: input.totalCostRaw,
      unitCostRaw: formatNumberInput(computedUnit, 4),
      anchor: 'total',
    };
  }

  if (nextAnchor === 'unit' && unit !== null && unit >= 0) {
    const computedTotal = roundTo(unit * qty, 2);
    return {
      quantityRaw: input.quantityRaw,
      totalCostRaw: formatNumberInput(computedTotal, 2),
      unitCostRaw: input.unitCostRaw,
      anchor: 'unit',
    };
  }

  return {
    quantityRaw: input.quantityRaw,
    totalCostRaw: input.totalCostRaw,
    unitCostRaw: input.unitCostRaw,
    anchor: nextAnchor,
  };
}

export interface BatchConsumption {
  consumed: number;
  consumedPercent: number;
}

export function calculateBatchConsumption(
  quantityInitial: number,
  quantityRemaining: number,
): BatchConsumption {
  if (!Number.isFinite(quantityInitial) || quantityInitial <= 0) {
    return { consumed: 0, consumedPercent: 0 };
  }
  const safeRemaining = Math.max(0, Math.min(quantityInitial, quantityRemaining));
  const consumed = roundTo(quantityInitial - safeRemaining, 3);
  const consumedPercent = Math.max(0, Math.min(100, Math.round((consumed / quantityInitial) * 100)));
  return { consumed, consumedPercent };
}
