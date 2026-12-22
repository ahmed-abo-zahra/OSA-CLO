import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countedOrders, netOrderItems } from '../src/lib/order-revenue.ts';

const sum = (items) => items.reduce((total, item) => total + item.unit_price * item.quantity, 0);
const items = [{ quantity: 2, unit_price: 100 }, { quantity: 1, unit_price: 300 }];

test('discounts reduce revenue', () => {
  assert.equal(Math.round(sum(netOrderItems([{ status: 'closed', total_amount: 450, order_items: items }])) * 100), 45000);
});
test('cancelled orders are not revenue', () => {
  const orders = [{ status: 'cancelled', total_amount: 500, order_items: items }];
  assert.equal(countedOrders(orders).length, 0);
  assert.equal(sum(netOrderItems(orders)), 0);
});
test('free and empty orders do not divide by zero', () => {
  assert.equal(sum(netOrderItems([{ status: 'closed', total_amount: 0, order_items: items }])), 0);
  assert.deepEqual(netOrderItems([{ status: 'pending', total_amount: 0 }]), []);
});
