import { convertStockQty } from "@/lib/stock-units.ts";
import { normalizeSupplyRecipeForDb } from "@/lib/supply-recipe.ts";

/** A supply row as a cost source: its reference price is per one `stockUnit`. */
export type CostSupply = { price: number; stockUnit?: string | null };

export type UnitCost = { cost: number; source: "recipe" | "manual" };

/**
 * Cost of one sold unit. A supply recipe wins (ingredients × their reference price, converted
 * into each ingredient's stock unit); otherwise the manual `costPrice`; otherwise unknown.
 */
export function menuItemUnitCost(
  item: { supplyRecipe?: unknown; costPrice?: number | null },
  supplyById: ReadonlyMap<string, CostSupply>,
): UnitCost | null {
  const recipe = normalizeSupplyRecipeForDb(item.supplyRecipe) ?? [];
  if (recipe.length > 0) {
    let cost = 0;
    for (const line of recipe) {
      const supply = supplyById.get(line.supplyMenuItemId);
      if (!supply) continue;
      const qty = convertStockQty(line.qtyPerUnit, line.unit, supply.stockUnit);
      if (qty == null) continue;
      cost += qty * Math.max(0, Number(supply.price) || 0);
    }
    return { cost, source: "recipe" };
  }
  const manual = Number(item.costPrice);
  return Number.isFinite(manual) && manual > 0 ? { cost: manual, source: "manual" } : null;
}

/** Profit and margin of one unit sold at `price`; margin is null when the price is zero. */
export function unitMargin(price: number, cost: number): { profit: number; marginPercent: number | null } {
  const profit = price - cost;
  return { profit, marginPercent: price > 0 ? (profit / price) * 100 : null };
}
