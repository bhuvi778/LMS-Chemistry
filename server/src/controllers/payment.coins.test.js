import test from 'node:test';
import assert from 'node:assert/strict';
import Razorpay from 'razorpay';
import Course from '../models/Course.js';
import TestSeries from '../models/TestSeries.js';
import Enrollment from '../models/Enrollment.js';
import CourseEmiAgreement from '../models/CourseEmiAgreement.js';
import TestSeriesEnrollment from '../models/TestSeriesEnrollment.js';
import User from '../models/User.js';
import Payment from '../models/Payment.js';
import BankTransferRequest from '../models/BankTransferRequest.js';
import { createOrder } from './payment.controller.js';
import { submitBankTransfer } from './bankTransfer.controller.js';
import { getCoinRedemption } from '../utils/pricing.js';
import { getCoinRedemption as previewRedemption } from '../../../client/src/utils/pricing.js';

const courseId = '000000000000000000000001';
const studentId = '000000000000000000000002';
const seriesId = '000000000000000000000003';

function run(handler, body) {
  return new Promise((resolve, reject) => {
    const res = {
      statusCode: 200,
      status(code) { this.statusCode = code; return this; },
      json(data) { resolve({ status: this.statusCode, data }); },
    };
    try {
      handler({ body, user: { _id: studentId, name: 'QA' } }, res,
        error => resolve({ status: res.statusCode, error }));
    } catch (error) { reject(error); }
  });
}

function setup(t, { price = 1000, balance = 10000, power = false, existing = null } = {}) {
  const item = { _id: courseId, title: 'QA Course', price, isPowerCourse: power };
  const saved = { payments: [], transfers: [], orders: [] };
  t.mock.method(Course, 'findById', async () => item);
  t.mock.method(TestSeries, 'findById', async () => ({ ...item, _id: seriesId }));
  t.mock.method(User, 'findById', async () => ({ coins: balance }));
  t.mock.method(Enrollment, 'findOne', async () => existing);
  t.mock.method(CourseEmiAgreement, 'exists', async () => null);
  t.mock.method(TestSeriesEnrollment, 'findOne', async () => null);
  t.mock.method(Enrollment, 'countDocuments', async () => 0);
  t.mock.method(Payment, 'exists', async () => null);
  t.mock.method(Payment, 'create', async data => { saved.payments.push(data); return { ...data, _id: 'qa-payment' }; });
  t.mock.method(BankTransferRequest, 'create', async data => { saved.transfers.push(data); return data; });
  for (const [key, value] of Object.entries({ RAZORPAY_KEY_ID: 'qa-key', RAZORPAY_KEY_SECRET: 'qa-secret' })) {
    const original = process.env[key];
    process.env[key] = value;
    t.after(() => { if (original === undefined) delete process.env[key]; else process.env[key] = original; });
  }
  t.mock.method(Razorpay.prototype, 'addResources', function () {
    this.orders = { create: async data => {
      saved.orders.push(data);
      return { id: 'qa-order', amount: data.amount, currency: data.currency };
    } };
  });
  return { item, saved };
}

test('coin cap preserves at least half the payable amount, including decimals, and matches browser previews', () => {
  for (const amount of [0, 0.01, 1, 1.99, 2, 99.99, 999, 1000, 1000.99]) {
    for (const balance of [0, 30, 50, 250, 10000]) {
      const discount = getCoinRedemption(amount, balance);
      assert.ok(Number.isInteger(discount));
      assert.ok(discount <= amount / 2 && discount <= balance);
      assert.equal(previewRedemption(amount, balance), discount);
      if (amount > 0) assert.ok(amount - discount > 0);
    }
  }
  for (const bad of [-1, NaN, Infinity, 'invalid']) {
    assert.equal(getCoinRedemption(bad, 1000), 0);
    assert.equal(getCoinRedemption(1000, bad), 0);
  }
});

for (const itemType of ['course', 'test_series']) {
  const idBody = itemType === 'course' ? { courseId } : { testSeriesId: seriesId };

  test(`${itemType}: online checkout caps a large wallet at 50% and adds handling fees afterward`, async t => {
    const { saved } = setup(t);
    const result = await run(createOrder, { ...idBody, redeemCoins: true, coinDiscount: 1000, coinsRedeemed: 1000 });
    assert.equal(result.error, undefined);
    assert.equal(result.status, 201);
    assert.equal(result.data.free, false);
    assert.equal(saved.payments[0].coinsRedeemed, 500);
    assert.equal(saved.payments[0].baseAmount, 500);
    assert.equal(saved.payments[0].handlingFee, 15);
    assert.equal(saved.orders[0].amount, 51500);
  });

  test(`${itemType}: a coupon is applied before the coin cap`, async t => {
    const { item, saved } = setup(t);
    item.discountCoupons = [{ code: 'SAVE', isActive: true, discountType: 'percent', discountValue: 80 }];
    const result = await run(createOrder, { ...idBody, redeemCoins: true, couponCode: 'SAVE' });
    assert.equal(result.error, undefined);
    assert.equal(saved.payments[0].discountAmount, 800);
    assert.equal(saved.payments[0].coinsRedeemed, 100);
    assert.equal(saved.payments[0].baseAmount, 100);
    assert.equal(saved.orders[0].amount, 10300);
  });

  test(`${itemType}: bank transfers use server pricing despite a forged submitted amount`, async t => {
    const { saved } = setup(t);
    const result = await run(submitBankTransfer, { ...idBody, itemType, baseAmount: 1, redeemCoins: true });
    assert.equal(result.error, undefined);
    assert.equal(result.status, 201);
    assert.equal(saved.transfers[0].coinsRedeemed, 500);
    assert.equal(saved.transfers[0].baseAmount, 500);
    assert.equal(saved.transfers[0].totalAmount, 515);
  });

  test(`${itemType}: declining redemption preserves the full price and wallet`, async t => {
    const { saved } = setup(t);
    const result = await run(createOrder, { ...idBody, redeemCoins: false });
    assert.equal(result.error, undefined);
    assert.equal(saved.payments[0].coinsRedeemed, 0);
    assert.equal(saved.payments[0].baseAmount, 1000);
    assert.equal(saved.orders[0].amount, 103000);
  });
}

test('Power Batch also respects the 50% cap with its existing 30-coin minimum', async t => {
  const { saved } = setup(t, { price: 40, balance: 30, power: true });
  const result = await run(createOrder, { courseId, redeemCoins: true });
  assert.equal(result.error, undefined);
  assert.equal(saved.payments[0].coinsRedeemed, 20);
  assert.equal(saved.payments[0].baseAmount, 20);
});

test('test-series bank transfers retain the 50-coin eligibility minimum', async t => {
  const { saved } = setup(t, { balance: 50 });
  const result = await run(submitBankTransfer, { itemType: 'test_series', testSeriesId: seriesId, redeemCoins: true });
  assert.equal(result.error, undefined);
  assert.equal(saved.transfers[0].coinsRedeemed, 50);
  assert.equal(saved.transfers[0].baseAmount, 950);
});

test('below-minimum wallets cannot redeem through the online API', async t => {
  const { saved } = setup(t, { balance: 249 });
  const result = await run(createOrder, { courseId, redeemCoins: true });
  assert.equal(result.status, 400);
  assert.match(result.error.message, /Minimum 250/);
  assert.equal(saved.orders.length, 0);
});

test('course upgrades cap coins against the remaining upgrade fee in both payment flows', async t => {
  const { saved } = setup(t, { existing: { planType: 'batch', pricePaid: 1000 } });
  for (const handler of [createOrder, submitBankTransfer]) {
    const result = await run(handler, { itemType: 'course', courseId, planType: 'pro', baseAmount: 1, redeemCoins: true });
    assert.equal(result.error, undefined);
  }
  for (const record of [...saved.payments, ...saved.transfers]) {
    assert.equal(record.coinsRedeemed, 125);
    assert.equal(record.baseAmount, 125);
  }
});

test('bank transfers preserve decimal prices and floor whole coins below half', async t => {
  const { saved } = setup(t, { price: 999.99 });
  const result = await run(submitBankTransfer, { itemType: 'course', courseId, redeemCoins: true });
  assert.equal(result.error, undefined);
  assert.equal(saved.transfers[0].coinsRedeemed, 499);
  assert.equal(saved.transfers[0].baseAmount, 500.99);
  assert.equal(saved.transfers[0].totalAmount, 516.02);
});
