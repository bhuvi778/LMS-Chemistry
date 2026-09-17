import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STORE_FREE_DELIVERY_THRESHOLD,
  qualifiesForFreeStoreDelivery,
  resolveStoreDeliveryCharge,
} from './storeDelivery.js';

test('₹500 inclusive subtotal unlocks free delivery', () => {
  assert.equal(STORE_FREE_DELIVERY_THRESHOLD, 500);
  assert.equal(qualifiesForFreeStoreDelivery(499.99), false);
  assert.equal(qualifiesForFreeStoreDelivery(500), true);
  assert.equal(qualifiesForFreeStoreDelivery(750), true);
});

test('delivery is charged only below threshold for shippable orders', () => {
  assert.equal(resolveStoreDeliveryCharge({ requiresShipping: true, configuredDeliveryCharge: 60, orderSubtotal: 499 }), 60);
  assert.equal(resolveStoreDeliveryCharge({ requiresShipping: true, configuredDeliveryCharge: 60, orderSubtotal: 500 }), 0);
  assert.equal(resolveStoreDeliveryCharge({ requiresShipping: false, configuredDeliveryCharge: 60, orderSubtotal: 100 }), 0);
});
