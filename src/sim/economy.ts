export const TOWER_SELL_REFUND_RATE = 0.75;

export function towerSellRefund(cost: number): number {
  return Math.floor(cost * TOWER_SELL_REFUND_RATE);
}
