import type {
  CartItem,
  CategorySlug,
  Coupon,
  CustomerSummary,
  FilterState,
  Order,
  PaymentMethod,
  Product,
  ShippingAddress,
} from '../types/store';

export const FREE_SHIPPING_THRESHOLD = 299;
export const STANDARD_SHIPPING_COST = 24.9;
export const PIX_DISCOUNT_RATE = 0.05;

export function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function calcDiscountPercent(price: number, originalPrice?: number): number {
  if (!originalPrice || originalPrice <= price) return 0;
  return Math.round(((originalPrice - price) / originalPrice) * 100);
}

export function calcPixPrice(price: number): number {
  return Math.round(price * (1 - PIX_DISCOUNT_RATE) * 100) / 100;
}

export function getTotalStock(product: Product): number {
  return Object.values(product.sizes).reduce((sum, qty) => sum + Math.max(0, qty), 0);
}

export function getAvailableSizes(product: Product): string[] {
  return Object.entries(product.sizes)
    .filter(([, qty]) => qty > 0)
    .map(([size]) => size);
}

export function getCategoryLabel(slug: CategorySlug): string {
  const labels: Record<CategorySlug, string> = {
    all: 'Toda a Loja',
    tenis: 'Tênis',
    chinelos: 'Chinelos',
    camisetas: 'Camisetas',
    bermudas: 'Bermudas',
    acessorios: 'Acessórios',
    outlet: 'Outlet',
  };
  return labels[slug] ?? 'Catálogo';
}

export function filterAndSortProducts(products: Product[], filters: FilterState): Product[] {
  const normalizedSearch = filters.search.trim().toLowerCase();

  const filtered = products.filter((product) => {
    if (filters.category === 'outlet') {
      const hasDiscount = calcDiscountPercent(product.price, product.originalPrice) > 0;
      if (!product.isOutlet && !hasDiscount) return false;
    } else if (filters.category !== 'all') {
      if (product.category !== filters.category) return false;
    }

    if (filters.brand && filters.brand !== 'all') {
      if (product.brand.toLowerCase() !== filters.brand.toLowerCase()) return false;
    }

    if (filters.size && filters.size !== 'all') {
      const qty = product.sizes[filters.size] ?? 0;
      if (qty <= 0) return false;
    }

    if (filters.maxPrice !== null && product.price > filters.maxPrice) {
      return false;
    }

    if (normalizedSearch.length > 0) {
      const haystack = [
        product.name,
        product.brand,
        product.sku,
        product.colorName,
        product.material,
        getCategoryLabel(product.category),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(normalizedSearch)) return false;
    }

    return true;
  });

  const sorted = [...filtered];
  switch (filters.sort) {
    case 'price_asc':
      sorted.sort((a, b) => a.price - b.price);
      break;
    case 'price_desc':
      sorted.sort((a, b) => b.price - a.price);
      break;
    case 'discount_desc':
      sorted.sort(
        (a, b) =>
          calcDiscountPercent(b.price, b.originalPrice) -
          calcDiscountPercent(a.price, a.originalPrice)
      );
      break;
    case 'featured':
    default:
      sorted.sort((a, b) => {
        const featuredDiff = Number(Boolean(b.featured)) - Number(Boolean(a.featured));
        if (featuredDiff !== 0) return featuredDiff;
        return b.soldCount - a.soldCount;
      });
      break;
  }
  return sorted;
}

export interface CartTotals {
  subtotal: number;
  couponDiscount: number;
  pixDiscount: number;
  shippingCost: number;
  total: number;
  itemCount: number;
  freeShippingRemaining: number;
  freeShippingProgress: number;
  appliedCoupon: Coupon | null;
  couponError: string | null;
}

export function calculateCartTotals(
  cartItems: CartItem[],
  products: Product[],
  coupons: Coupon[],
  couponCodeInput: string,
  paymentMethod: PaymentMethod = 'credit_card',
  expressShipping = false
): CartTotals {
  let subtotal = 0;
  let itemCount = 0;

  for (const item of cartItems) {
    const product = products.find((p) => p.id === item.productId);
    if (!product || item.quantity <= 0) continue;
    subtotal += product.price * item.quantity;
    itemCount += item.quantity;
  }

  subtotal = Math.round(subtotal * 100) / 100;

  const trimmedCode = couponCodeInput.trim().toUpperCase();
  let appliedCoupon: Coupon | null = null;
  let couponDiscount = 0;
  let couponError: string | null = null;

  if (trimmedCode.length > 0) {
    const found = coupons.find((c) => c.code.toUpperCase() === trimmedCode);
    if (!found || !found.active) {
      couponError = 'Cupom inválido ou expirado.';
    } else if (subtotal < found.minOrder) {
      couponError = `Pedido mínimo de ${formatBRL(found.minOrder)} para este cupom.`;
    } else {
      appliedCoupon = found;
      if (found.type === 'percent') {
        couponDiscount = Math.round(subtotal * (found.value / 100) * 100) / 100;
      } else {
        couponDiscount = Math.min(subtotal, found.value);
      }
    }
  }

  const afterCoupon = Math.max(0, Math.round((subtotal - couponDiscount) * 100) / 100);
  const pixDiscount =
    paymentMethod === 'pix'
      ? Math.round(afterCoupon * PIX_DISCOUNT_RATE * 100) / 100
      : 0;

  const isFreeShipping = subtotal >= FREE_SHIPPING_THRESHOLD || subtotal === 0;
  let shippingCost = 0;
  if (subtotal > 0) {
    if (expressShipping) {
      shippingCost = isFreeShipping ? 19.9 : 39.9;
    } else {
      shippingCost = isFreeShipping ? 0 : STANDARD_SHIPPING_COST;
    }
  }

  const total = Math.max(
    0,
    Math.round((afterCoupon - pixDiscount + shippingCost) * 100) / 100
  );

  const freeShippingRemaining = Math.max(
    0,
    Math.round((FREE_SHIPPING_THRESHOLD - subtotal) * 100) / 100
  );
  const freeShippingProgress = Math.min(
    100,
    Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100)
  );

  return {
    subtotal,
    couponDiscount,
    pixDiscount,
    shippingCost,
    total,
    itemCount,
    freeShippingRemaining,
    freeShippingProgress,
    appliedCoupon,
    couponError,
  };
}

export interface ShippingEstimate {
  regionLabel: string;
  standardDays: string;
  standardCost: number;
  expressDays: string;
  expressCost: number;
}

export function estimateShippingByCep(
  cepRaw: string,
  subtotal: number
): ShippingEstimate | { error: string } {
  const digits = cepRaw.replace(/\D/g, '');
  if (digits.length !== 8) {
    return { error: 'Informe um CEP válido com 8 dígitos.' };
  }

  const firstDigit = Number(digits[0]);
  const qualifiesFree = subtotal >= FREE_SHIPPING_THRESHOLD;

  if (firstDigit <= 3) {
    return {
      regionLabel: 'Sudeste (Entrega Rápida)',
      standardDays: '2 a 4 dias úteis',
      standardCost: qualifiesFree ? 0 : 18.9,
      expressDays: '1 a 2 dias úteis',
      expressCost: qualifiesFree ? 14.9 : 32.9,
    };
  }
  if (firstDigit >= 8) {
    return {
      regionLabel: 'Sul',
      standardDays: '3 a 5 dias úteis',
      standardCost: qualifiesFree ? 0 : 22.9,
      expressDays: '2 dias úteis',
      expressCost: qualifiesFree ? 18.9 : 36.9,
    };
  }
  return {
    regionLabel: 'Demais Regiões',
    standardDays: '5 a 8 dias úteis',
    standardCost: qualifiesFree ? 0 : STANDARD_SHIPPING_COST,
    expressDays: '3 a 4 dias úteis',
    expressCost: qualifiesFree ? 22.9 : 42.9,
  };
}

export function validateCheckoutForm(address: ShippingAddress): Record<string, string> {
  const errors: Record<string, string> = {};

  if (address.fullName.trim().length < 3) {
    errors.fullName = 'Informe seu nome completo.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address.email.trim())) {
    errors.email = 'Informe um e-mail válido.';
  }
  if (address.phone.replace(/\D/g, '').length < 10) {
    errors.phone = 'Informe um telefone com DDD.';
  }
  if (address.cpf.replace(/\D/g, '').length !== 11) {
    errors.cpf = 'Informe um CPF válido com 11 dígitos.';
  }
  if (address.cep.replace(/\D/g, '').length !== 8) {
    errors.cep = 'Informe um CEP com 8 dígitos.';
  }
  if (address.street.trim().length < 3) {
    errors.street = 'Informe o endereço.';
  }
  if (address.number.trim().length === 0) {
    errors.number = 'Informe o número.';
  }
  if (address.city.trim().length < 2) {
    errors.city = 'Informe a cidade.';
  }
  if (address.state.trim().length !== 2) {
    errors.state = 'UF inválida (ex: SP).';
  }

  return errors;
}

export interface AdminMetrics {
  totalOrders: number;
  totalRevenue: number;
  averageTicket: number;
  uniqueCustomers: number;
  pendingOrders: number;
  lowStockProducts: number;
}

export function computeAdminMetrics(orders: Order[], products: Product[]): AdminMetrics {
  const validOrders = orders.filter((o) => o.status !== 'Cancelado');
  const totalRevenue =
    Math.round(validOrders.reduce((sum, order) => sum + order.total, 0) * 100) / 100;
  const totalOrders = orders.length;
  const averageTicket =
    validOrders.length > 0
      ? Math.round((totalRevenue / validOrders.length) * 100) / 100
      : 0;
  const uniqueEmails = new Set(orders.map((o) => o.customerEmail.toLowerCase()));
  const pendingOrders = orders.filter((o) => o.status === 'Pendente').length;
  const lowStockProducts = products.filter((p) => getTotalStock(p) <= 6).length;

  return {
    totalOrders,
    totalRevenue,
    averageTicket,
    uniqueCustomers: uniqueEmails.size,
    pendingOrders,
    lowStockProducts,
  };
}

export function computeCustomersFromOrders(orders: Order[]): CustomerSummary[] {
  const byEmail = new Map<string, CustomerSummary>();

  for (const order of orders) {
    const key = order.customerEmail.toLowerCase();
    const existing = byEmail.get(key);
    const validSpent = order.status === 'Cancelado' ? 0 : order.total;

    if (!existing) {
      byEmail.set(key, {
        email: order.customerEmail,
        name: order.customerName,
        phone: order.customerPhone,
        city: order.city,
        state: order.state,
        ordersCount: 1,
        totalSpent: validSpent,
        lastOrderDate: order.createdAt,
      });
    } else {
      existing.ordersCount += 1;
      existing.totalSpent = Math.round((existing.totalSpent + validSpent) * 100) / 100;
      if (order.createdAt > existing.lastOrderDate) {
        existing.lastOrderDate = order.createdAt;
      }
    }
  }

  return Array.from(byEmail.values()).sort((a, b) => b.totalSpent - a.totalSpent);
}

export interface CategoryStat {
  slug: Exclude<CategorySlug, 'all' | 'outlet'>;
  label: string;
  productCount: number;
  stockUnits: number;
  soldUnits: number;
}

export function computeCategoryStats(products: Product[]): CategoryStat[] {
  const categories: Exclude<CategorySlug, 'all' | 'outlet'>[] = [
    'tenis',
    'chinelos',
    'camisetas',
    'bermudas',
    'acessorios',
  ];

  return categories.map((slug) => {
    const matching = products.filter((p) => p.category === slug);
    return {
      slug,
      label: getCategoryLabel(slug),
      productCount: matching.length,
      stockUnits: matching.reduce((sum, p) => sum + getTotalStock(p), 0),
      soldUnits: matching.reduce((sum, p) => sum + p.soldCount, 0),
    };
  });
}
