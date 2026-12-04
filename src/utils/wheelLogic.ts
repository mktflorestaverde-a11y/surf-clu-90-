import type { Coupon, RewardWallet, WheelSpinHistoryItem } from '../types/store';

export const WHEEL_COIN_PURCHASE_STEP = 150;

export interface WheelSegmentConfig {
  index: number;
  percent: 5 | 10 | 15;
  label: string;
  sublabel: string;
  fillHex: string;
  textHex: string;
}

export const WHEEL_SEGMENTS: WheelSegmentConfig[] = [
  {
    index: 0,
    percent: 5,
    label: '5% OFF',
    sublabel: 'CUPOM',
    fillHex: '#0F172A',
    textHex: '#F8FAFC',
  },
  {
    index: 1,
    percent: 10,
    label: '10% OFF',
    sublabel: 'CLUB',
    fillHex: '#0B63CE',
    textHex: '#FFFFFF',
  },
  {
    index: 2,
    percent: 15,
    label: '15% OFF',
    sublabel: 'PRO',
    fillHex: '#D97706',
    textHex: '#FFFFFF',
  },
  {
    index: 3,
    percent: 5,
    label: '5% OFF',
    sublabel: 'CUPOM',
    fillHex: '#1E293B',
    textHex: '#F8FAFC',
  },
  {
    index: 4,
    percent: 10,
    label: '10% OFF',
    sublabel: 'CLUB',
    fillHex: '#0369A1',
    textHex: '#FFFFFF',
  },
  {
    index: 5,
    percent: 15,
    label: '15% OFF',
    sublabel: 'MAX',
    fillHex: '#B45309',
    textHex: '#FFFFFF',
  },
];

export function createInitialRewardWallet(): RewardWallet {
  return {
    coins: 1,
    initialSpinClaimed: false,
    totalEarnedCoins: 1,
    history: [],
  };
}

/**
 * Every R$ 150,00 in a completed purchase awards +1 spin coin.
 */
export function calculateEarnedCoinsForOrder(orderTotal: number): number {
  if (!Number.isFinite(orderTotal) || orderTotal < WHEEL_COIN_PURCHASE_STEP) {
    return 0;
  }
  return Math.floor(orderTotal / WHEEL_COIN_PURCHASE_STEP);
}

/**
 * Returns how much remains until the next coin milestone is reached.
 */
export function calculateAmountToNextCoin(amount: number): number {
  if (!Number.isFinite(amount) || amount <= 0) {
    return WHEEL_COIN_PURCHASE_STEP;
  }
  const mod = Math.round((amount % WHEEL_COIN_PURCHASE_STEP) * 100) / 100;
  if (mod === 0) return WHEEL_COIN_PURCHASE_STEP;
  return Math.round((WHEEL_COIN_PURCHASE_STEP - mod) * 100) / 100;
}

/**
 * Computes the next wheel CSS rotation in degrees so the target segment lands
 * squarely under the top pointer (12 o'clock / 0°).
 * Each segment i spans [i * sliceAngle, (i + 1) * sliceAngle] clockwise from top.
 */
export function computeWheelTargetRotation(
  currentRotationDeg: number,
  segmentIndex: number,
  extraTurns = 5
): number {
  const count = WHEEL_SEGMENTS.length;
  const safeIndex = ((segmentIndex % count) + count) % count;
  const sliceAngle = 360 / count;
  const wedgeCenterFromTop = safeIndex * sliceAngle + sliceAngle / 2;
  // Rotating wheel clockwise by `targetMod` moves `wedgeCenterFromTop` back to 0° (top pointer)
  const targetMod = (360 - wedgeCenterFromTop + 360) % 360;
  const currentMod = ((currentRotationDeg % 360) + 360) % 360;
  const deltaMod = (targetMod - currentMod + 360) % 360;
  const turns = Math.max(1, Math.floor(extraTurns));
  return currentRotationDeg + turns * 360 + deltaMod;
}

export function pickRandomWheelSegmentIndex(randomUnit = Math.random()): number {
  const clamped = Math.max(0, Math.min(0.999999, randomUnit));
  return Math.floor(clamped * WHEEL_SEGMENTS.length);
}

export function buildWheelCoupon(
  percent: 5 | 10 | 15,
  suffixRaw: string
): Coupon {
  const cleanSuffix = suffixRaw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6)
    .padEnd(4, '7');
  const code = `ROLETA${percent}-${cleanSuffix}`;
  return {
    id: `cp-wheel-${Date.now()}-${cleanSuffix}`,
    code,
    type: 'percent',
    value: percent,
    minOrder: 0,
    active: true,
    uses: 0,
  };
}

export function applyWheelSpinToWallet(
  wallet: RewardWallet,
  historyEntry: WheelSpinHistoryItem
): RewardWallet {
  if (wallet.coins <= 0) {
    throw new Error('Sem moedas disponíveis para girar a roleta.');
  }
  return {
    ...wallet,
    coins: Math.max(0, wallet.coins - 1),
    initialSpinClaimed: true,
    history: [historyEntry, ...wallet.history].slice(0, 20),
  };
}

export function creditPurchaseCoinsToWallet(
  wallet: RewardWallet,
  orderTotal: number
): { wallet: RewardWallet; coinsEarned: number } {
  const coinsEarned = calculateEarnedCoinsForOrder(orderTotal);
  if (coinsEarned <= 0) {
    return { wallet, coinsEarned: 0 };
  }
  return {
    coinsEarned,
    wallet: {
      ...wallet,
      coins: wallet.coins + coinsEarned,
      totalEarnedCoins: wallet.totalEarnedCoins + coinsEarned,
    },
  };
}

export function executeWheelSpin(
  wallet: RewardWallet,
  randomUnit = Math.random(),
  suffixRaw = Math.random().toString(36).slice(2, 6).toUpperCase()
): {
  winningIndex: number;
  discountPercent: 5 | 10 | 15;
  coupon: Coupon;
  wallet: RewardWallet;
} {
  if (wallet.coins <= 0) {
    throw new Error(
      'Você não possui moedas disponíveis. Compre R$ 150 ou mais para ganhar +1 moeda.'
    );
  }
  const winningIndex = pickRandomWheelSegmentIndex(randomUnit);
  const segment = WHEEL_SEGMENTS[winningIndex];
  const coupon = buildWheelCoupon(segment.percent, suffixRaw);
  const historyItem: WheelSpinHistoryItem = {
    id: `spin-${Date.now()}-${coupon.code.slice(-4)}`,
    couponCode: coupon.code,
    discountPercent: segment.percent,
    spunAt: new Date().toISOString(),
  };
  const nextWallet = applyWheelSpinToWallet(wallet, historyItem);
  return {
    winningIndex,
    discountPercent: segment.percent,
    coupon,
    wallet: nextWallet,
  };
}

export function sanitizeRewardWallet(raw: unknown): RewardWallet {
  const fallback = createInitialRewardWallet();
  if (!raw || typeof raw !== 'object') return fallback;
  const candidate = raw as Partial<RewardWallet>;
  if (typeof candidate.coins !== 'number' || !Number.isFinite(candidate.coins)) {
    return fallback;
  }
  const history = Array.isArray(candidate.history) ? candidate.history : [];
  const initialSpinClaimed =
    Boolean(candidate.initialSpinClaimed) || history.length > 0;
  return {
    coins: Math.max(0, Math.floor(candidate.coins)),
    initialSpinClaimed,
    totalEarnedCoins: Math.max(
      initialSpinClaimed ? 1 : 0,
      Math.floor(
        typeof candidate.totalEarnedCoins === 'number' &&
          Number.isFinite(candidate.totalEarnedCoins)
          ? candidate.totalEarnedCoins
          : candidate.coins
      )
    ),
    history: history.slice(0, 20),
  };
}

