import type { Product } from '../types/store';

export type KitSlotKey = 'shirt' | 'shorts' | 'sandal';

export type KitCameraPreset = 'full' | 'shirt' | 'shorts' | 'sandals' | 'back';

export type MannequinPose = 'athletic' | 'neutral';

export interface CameraPresetConfig {
  id: KitCameraPreset;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export interface KitSelectionIds {
  shirtId?: string;
  shortsId?: string;
  sandalId?: string;
  shirtSize?: string;
  shortsSize?: string;
  sandalSize?: string;
}

export interface ResolvedKitSlot {
  slot: KitSlotKey;
  product: Product;
  size: string;
  availableSizes: string[];
}

export interface ResolvedKitSelection {
  shirt: ResolvedKitSlot | null;
  shorts: ResolvedKitSlot | null;
  sandal: ResolvedKitSlot | null;
}

export interface KitCatalogBuckets {
  shirts: Product[];
  shorts: Product[];
  sandals: Product[];
}

export interface KitPricingSummary {
  itemCount: number;
  subtotal: number;
  originalTotal: number;
  promoSavings: number;
  pixTotal: number;
  installmentValue: number;
  installments: number;
  freeShippingEligible: boolean;
}

export interface GarmentVisualSpec {
  baseHex: string;
  accentHex: string;
  trimHex: string;
  isLightColor: boolean;
  roughness: number;
  metalness: number;
  fabricPattern: 'cotton_weave' | 'dry_tech' | 'chino_twill' | 'elastomer';
  sandalStyle: 'slide' | 'thong';
  stripeStyle: 'chest_band' | 'shoulder_piping' | 'minimal';
  brandLabel: string;
}

export const KIT_CAMERA_PRESETS: Record<KitCameraPreset, CameraPresetConfig> = {
  full: {
    id: 'full',
    label: 'Corpo Inteiro',
    position: [0.30, 1.05, 3.34],
    target: [0, 0.84, 0],
  },
  shirt: {
    id: 'shirt',
    label: 'Camisa',
    position: [0.20, 1.32, 1.38],
    target: [0, 1.24, 0],
  },
  shorts: {
    id: 'shorts',
    label: 'Bermuda',
    position: [0.22, 0.86, 1.36],
    target: [0, 0.76, 0],
  },
  sandals: {
    id: 'sandals',
    label: 'Chinelo',
    position: [0.36, 0.30, 1.06],
    target: [0, 0.06, 0.06],
  },
  back: {
    id: 'back',
    label: 'Costas',
    position: [-0.26, 1.10, -3.02],
    target: [0, 0.88, 0],
  },
};

export function getCameraPreset(preset: KitCameraPreset): CameraPresetConfig {
  return KIT_CAMERA_PRESETS[preset] ?? KIT_CAMERA_PRESETS.full;
}

export function getKitCatalog(products: Product[]): KitCatalogBuckets {
  return {
    shirts: products.filter((p) => p.category === 'camisetas'),
    shorts: products.filter((p) => p.category === 'bermudas'),
    sandals: products.filter((p) => p.category === 'chinelos'),
  };
}

export function getSortedAvailableSizes(product: Product): string[] {
  const preferredOrder = ['P', 'M', 'G', 'GG', '38', '39', '40', '41', '42', '43', '44', 'Único'];
  return Object.entries(product.sizes)
    .filter(([, qty]) => qty > 0)
    .map(([size]) => size)
    .sort((a, b) => {
      const ia = preferredOrder.indexOf(a);
      const ib = preferredOrder.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });
}

export function getDefaultSizeForProduct(product: Product, preferred?: string): string {
  const available = getSortedAvailableSizes(product);
  if (preferred && available.includes(preferred)) {
    return preferred;
  }
  if (available.length > 0) {
    if (available.includes('M')) return 'M';
    if (available.includes('40')) return '40';
    return available[0];
  }
  const allKeys = Object.keys(product.sizes);
  return allKeys[0] ?? 'Único';
}

export function resolveKitSelection(
  products: Product[],
  selection: KitSelectionIds
): ResolvedKitSelection {
  const { shirts, shorts, sandals } = getKitCatalog(products);

  const pickProduct = (list: Product[], id?: string): Product | null => {
    if (list.length === 0) return null;
    if (id) {
      const found = list.find((p) => p.id === id);
      if (found) return found;
    }
    return list[0];
  };

  const shirtProduct = pickProduct(shirts, selection.shirtId);
  const shortsProduct = pickProduct(shorts, selection.shortsId);
  const sandalProduct = pickProduct(sandals, selection.sandalId);

  return {
    shirt: shirtProduct
      ? {
          slot: 'shirt',
          product: shirtProduct,
          size: getDefaultSizeForProduct(shirtProduct, selection.shirtSize),
          availableSizes: getSortedAvailableSizes(shirtProduct),
        }
      : null,
    shorts: shortsProduct
      ? {
          slot: 'shorts',
          product: shortsProduct,
          size: getDefaultSizeForProduct(shortsProduct, selection.shortsSize),
          availableSizes: getSortedAvailableSizes(shortsProduct),
        }
      : null,
    sandal: sandalProduct
      ? {
          slot: 'sandal',
          product: sandalProduct,
          size: getDefaultSizeForProduct(sandalProduct, selection.sandalSize),
          availableSizes: getSortedAvailableSizes(sandalProduct),
        }
      : null,
  };
}

export function calculateKitPricing(
  slots: Array<ResolvedKitSlot | null>,
  freeShippingThreshold = 299
): KitPricingSummary {
  const active = slots.filter((s): s is ResolvedKitSlot => s !== null);
  const subtotal =
    Math.round(active.reduce((sum, s) => sum + s.product.price, 0) * 100) / 100;
  const originalTotal =
    Math.round(
      active.reduce(
        (sum, s) => sum + Math.max(s.product.price, s.product.originalPrice ?? s.product.price),
        0
      ) * 100
    ) / 100;
  const promoSavings = Math.max(0, Math.round((originalTotal - subtotal) * 100) / 100);
  const pixTotal = Math.round(subtotal * 0.95 * 100) / 100;
  const installments = subtotal >= 300 ? 12 : 6;
  const installmentValue = Math.round((subtotal / installments) * 100) / 100;

  return {
    itemCount: active.length,
    subtotal,
    originalTotal,
    promoSavings,
    pixTotal,
    installmentValue,
    installments,
    freeShippingEligible: subtotal >= freeShippingThreshold,
  };
}

export function computeRelativeLuminance(hex: string): number {
  const normalized = hex.replace('#', '').trim();
  const full =
    normalized.length === 3
      ? normalized
          .split('')
          .map((c) => c + c)
          .join('')
      : normalized.padEnd(6, '0').slice(0, 6);

  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;

  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);

  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function deriveGarmentVisualSpec(product: Product): GarmentVisualSpec {
  const baseHex = /^#[0-9a-fA-F]{6}$/.test(product.colorHex)
    ? product.colorHex
    : '#1E293B';
  const lum = computeRelativeLuminance(baseHex);
  const isLightColor = lum > 0.38;

  const materialLower = product.material.toLowerCase();
  const nameLower = product.name.toLowerCase();
  const brandUpper = product.brand.toUpperCase();

  let fabricPattern: GarmentVisualSpec['fabricPattern'] = 'cotton_weave';
  let roughness = 0.84;

  if (product.category === 'chinelos') {
    fabricPattern = 'elastomer';
    roughness = 0.46;
  } else if (
    materialLower.includes('dry-tech') ||
    materialLower.includes('ripstop') ||
    materialLower.includes('poliéster')
  ) {
    fabricPattern = 'dry_tech';
    roughness = 0.62;
  } else if (materialLower.includes('sarja')) {
    fabricPattern = 'chino_twill';
    roughness = 0.76;
  }

  const sandalStyle: GarmentVisualSpec['sandalStyle'] =
    product.category === 'chinelos' && nameLower.includes('slide') ? 'slide' : 'thong';

  let accentHex = isLightColor ? '#0F172A' : '#E2E8F0';
  let trimHex = isLightColor ? '#334155' : '#94A3B8';

  if (brandUpper.includes('NIKE') || nameLower.includes('aero')) {
    accentHex = isLightColor ? '#0B63CE' : '#F8FAFC';
    trimHex = '#60A5FA';
  } else if (brandUpper.includes('KENNER')) {
    accentHex = sandalStyle === 'slide' ? '#F8FAFC' : '#F59E0B';
    trimHex = '#38BDF8';
  } else if (brandUpper.includes('REDLEY')) {
    accentHex = '#9A3412';
    trimHex = '#E7D8C3';
  } else if (brandUpper.includes('UNDER')) {
    accentHex = '#CBD5E1';
    trimHex = '#475569';
  }

  let stripeStyle: GarmentVisualSpec['stripeStyle'] = 'minimal';
  if (product.category === 'camisetas') {
    stripeStyle =
      brandUpper.includes('NIKE') || nameLower.includes('aero')
        ? 'shoulder_piping'
        : 'chest_band';
  }

  return {
    baseHex,
    accentHex,
    trimHex,
    isLightColor,
    roughness,
    metalness: product.category === 'chinelos' ? 0.08 : 0.02,
    fabricPattern,
    sandalStyle,
    stripeStyle,
    brandLabel: brandUpper,
  };
}

export function buildCuratedComboSelection(
  products: Product[],
  comboIndex: number
): KitSelectionIds {
  const { shirts, shorts, sandals } = getKitCatalog(products);
  if (shirts.length === 0 || shorts.length === 0 || sandals.length === 0) {
    return {};
  }
  const shirt = shirts[comboIndex % shirts.length];
  const short = shorts[(comboIndex + 1) % shorts.length];
  const sandal = sandals[(comboIndex + 2) % sandals.length];

  return {
    shirtId: shirt.id,
    shortsId: short.id,
    sandalId: sandal.id,
    shirtSize: getDefaultSizeForProduct(shirt),
    shortsSize: getDefaultSizeForProduct(short),
    sandalSize: getDefaultSizeForProduct(sandal),
  };
}
