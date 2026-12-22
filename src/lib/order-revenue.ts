type RevenueItem = { quantity: number; unit_price: number };
type RevenueOrder<T extends RevenueItem> = { status: string; total_amount: number; order_items?: T[] };

/** Cancelled orders are not sales, so they never count toward revenue, profit, or balances. */
export function countedOrders<O extends { status: string }>(orders: O[]): O[] {
  return orders.filter((order) => order.status !== 'cancelled');
}

/** Sold items with each order's discount spread across its lines, so line totals add up to what was charged. */
export function netOrderItems<T extends RevenueItem>(orders: RevenueOrder<T>[]): T[] {
  return countedOrders(orders).flatMap((order) => {
    const items = order.order_items ?? [];
    const gross = items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0);
    const ratio = gross > 0 ? order.total_amount / gross : 1;
    return items.map((item) => ({ ...item, unit_price: item.unit_price * ratio }));
  });
}
