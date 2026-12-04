import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyWheelSpinToWallet,
  buildWheelCoupon,
  calculateAmountToNextCoin,
  calculateEarnedCoinsForOrder,
  computeWheelTargetRotation,
  createInitialRewardWallet,
  creditPurchaseCoinsToWallet,
  executeWheelSpin,
  pickRandomWheelSegmentIndex,
  sanitizeRewardWallet,
  WHEEL_SEGMENTS,
} from './wheelLogic.ts';

describe('wheelLogic', () => {
  it('contains only 5%, 10%, and 15% discount slices', () => {
    assert.equal(WHEEL_SEGMENTS.length, 6);
    for (const seg of WHEEL_SEGMENTS) {
      assert.ok([5, 10, 15].includes(seg.percent));
    }
  });

  it('awards 1 coin per full R$ 150 spent in an order', () => {
    assert.equal(calculateEarnedCoinsForOrder(0), 0);
    assert.equal(calculateEarnedCoinsForOrder(149.9), 0);
    assert.equal(calculateEarnedCoinsForOrder(150), 1);
    assert.equal(calculateEarnedCoinsForOrder(299.9), 1);
    assert.equal(calculateEarnedCoinsForOrder(300), 2);
    assert.equal(calculateEarnedCoinsForOrder(475.5), 3);
  });

  it('calculates remaining amount needed for the next R$ 150 coin', () => {
    assert.equal(calculateAmountToNextCoin(0), 150);
    assert.equal(calculateAmountToNextCoin(100), 50);
    assert.equal(calculateAmountToNextCoin(150), 150);
    assert.equal(calculateAmountToNextCoin(220), 80);
  });

  it('lands exact wedge center under the 12-o-clock pointer on target rotation', () => {
    const sliceAngle = 360 / WHEEL_SEGMENTS.length;
    for (let idx = 0; idx < WHEEL_SEGMENTS.length; idx++) {
      const targetDeg = computeWheelTargetRotation(120, idx, 5);
      assert.ok(targetDeg >= 120 + 5 * 360);
      const wedgeCenter = idx * sliceAngle + sliceAngle / 2;
      const pointerPos = (wedgeCenter + targetDeg) % 360;
      assert.ok(
        Math.abs(pointerPos) < 1e-6 || Math.abs(pointerPos - 360) < 1e-6,
        `Segment ${idx} landed at ${pointerPos} deg instead of 0 deg`
      );
    }
  });

  it('mints active percent coupon with zero minimum order and updates wallet cleanly', () => {
    const wallet0 = createInitialRewardWallet();
    assert.equal(wallet0.coins, 1);
    assert.equal(wallet0.initialSpinClaimed, false);

    const segIdx = pickRandomWheelSegmentIndex(0.45);
    const seg = WHEEL_SEGMENTS[segIdx];
    const coupon = buildWheelCoupon(seg.percent, 'AB12');
    assert.equal(coupon.type, 'percent');
    assert.equal(coupon.value, seg.percent);
    assert.equal(coupon.minOrder, 0);
    assert.equal(coupon.active, true);
    assert.ok(coupon.code.startsWith(`ROLETA${seg.percent}-`));

    const wallet1 = applyWheelSpinToWallet(wallet0, {
      id: 'spin-1',
      couponCode: coupon.code,
      discountPercent: seg.percent,
      spunAt: '2026-11-17T10:00:00Z',
    });
    assert.equal(wallet1.coins, 0);
    assert.equal(wallet1.initialSpinClaimed, true);
    assert.equal(wallet1.history.length, 1);

    assert.throws(() =>
      applyWheelSpinToWallet(wallet1, {
        id: 'spin-2',
        couponCode: 'FAIL',
        discountPercent: 5,
        spunAt: '2026-11-17T10:01:00Z',
      })
    );

    const credited = creditPurchaseCoinsToWallet(wallet1, 349.9);
    assert.equal(credited.coinsEarned, 2);
    assert.equal(credited.wallet.coins, 2);
    assert.equal(credited.wallet.totalEarnedCoins, 3);
  });

  it('executes complete local spin and sanitizes persisted wallets reliably', () => {
    const fresh = sanitizeRewardWallet(null);
    assert.equal(fresh.coins, 1);
    assert.equal(fresh.initialSpinClaimed, false);

    const outcome = executeWheelSpin(fresh, 0.9, 'SURF9');
    assert.equal(outcome.winningIndex, 5);
    assert.equal(outcome.discountPercent, 15);
    assert.equal(outcome.coupon.code, 'ROLETA15-SURF9');
    assert.equal(outcome.wallet.coins, 0);
    assert.equal(outcome.wallet.initialSpinClaimed, true);
    assert.equal(outcome.wallet.history.length, 1);

    assert.throws(() => executeWheelSpin(outcome.wallet, 0.2, 'FAIL'));
  });
});

