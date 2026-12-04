import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calcDiscountPercent,
  calcPixPrice,
  calculateCartTotals,
  computeAdminMetrics,
  computeCategoryStats,
  computeCustomersFromOrders,
  estimateShippingByCep,
  filterAndSortProducts,
  validateCheckoutForm,
} from './storeLogic';
import { getStoreTheme } from './storeTheme';
import type { Coupon, Order, Product, ShippingAddress } from '../types/store';

const sampleProducts: Product[] = [
  {
    id: 'p1',
    sku: 'SC-101',
    name: 'Tênis Court Low',
    brand: 'Nike',
    category: 'tenis',
    price: 499.9,
    originalPrice: 599.9,
    image: '/img/1.jpg',
    colorName: 'Preto/Branco',
    colorHex: '#111827',
    material: 'Couro',
    fit: 'Padrão',
    description: 'Tênis urbano.',
    details: ['Solado em borracha'],
    sizes: { '39': 4, '40': 0, '41': 6 },
    featured: true,
    soldCount: 42,
  },
  {
    id: 'p2',
    sku: 'SC-102',
    name: 'Chinelo Costa',
    brand: 'Kenner',
    category: 'chinelos',
    price: 134.9,
    originalPrice: 149.9,
    image: '/img/2.jpg',
    colorName: 'Preto',
    colorHex: '#0F172A',
    material: 'EVA',
    fit: 'Anatômico',
    description: 'Chinelo ergonômico.',
    details: ['Palmilha texturizada'],
    sizes: { '40': 2, '41': 1 },
    featured: false,
    isOutlet: true,
    soldCount: 28,
  },
];

const sampleCoupons: Coupon[] = [
  { id: 'c1', code: 'SURF10', type: 'percent', value: 10, minOrder: 150, active: true, uses: 12 },
  { id: 'c2', code: 'INATIVO', type: 'fixed', value: 50, minOrder: 0, active: false, uses: 0 },
];

test('discount and Pix price calculations are exact', () => {
  assert.equal(calcDiscountPercent(499.9, 599.9), 17);
  assert.equal(calcDiscountPercent(200, undefined), 0);
  assert.equal(calcPixPrice(100), 95);
});

test('filterAndSortProducts filters by category, size availability, search, and sorts by price', () => {
  const byCategory = filterAndSortProducts(sampleProducts, {
    category: 'tenis',
    brand: 'all',
    size: 'all',
    maxPrice: null,
    search: '',
    sort: 'featured',
  });
  assert.equal(byCategory.length, 1);
  assert.equal(byCategory[0].id, 'p1');

  const sizeForty = filterAndSortProducts(sampleProducts, {
    category: 'all',
    brand: 'all',
    size: '40',
    maxPrice: null,
    search: '',
    sort: 'price_asc',
  });
  // p1 has 0 stock in size 40, so only p2 matches
  assert.equal(sizeForty.length, 1);
  assert.equal(sizeForty[0].id, 'p2');

  const byBrandSearch = filterAndSortProducts(sampleProducts, {
    category: 'all',
    brand: 'all',
    size: 'all',
    maxPrice: null,
    search: 'kenner',
    sort: 'featured',
  });
  assert.equal(byBrandSearch.length, 1);
  assert.equal(byBrandSearch[0].brand, 'Kenner');
});

test('calculateCartTotals handles free shipping, coupon validation, and Pix discount', () => {
  const belowThreshold = calculateCartTotals(
    [{ productId: 'p2', size: '40', quantity: 1 }],
    sampleProducts,
    sampleCoupons,
    'SURF10',
    'credit_card'
  );
  assert.equal(belowThreshold.subtotal, 134.9);
  assert.equal(belowThreshold.couponDiscount, 0);
  assert.ok(belowThreshold.couponError?.includes('mínimo'));
  assert.equal(belowThreshold.shippingCost, 24.9);

  const aboveThresholdWithPix = calculateCartTotals(
    [{ productId: 'p1', size: '41', quantity: 1 }],
    sampleProducts,
    sampleCoupons,
    'surf10',
    'pix'
  );
  assert.equal(aboveThresholdWithPix.subtotal, 499.9);
  assert.equal(aboveThresholdWithPix.couponDiscount, 49.99);
  assert.equal(aboveThresholdWithPix.shippingCost, 0);
  assert.equal(aboveThresholdWithPix.pixDiscount, 22.5);
  assert.equal(aboveThresholdWithPix.total, 427.41);
  assert.equal(aboveThresholdWithPix.appliedCoupon?.code, 'SURF10');
});

test('estimateShippingByCep validates CEP format and computes regional shipping', () => {
  const invalid = estimateShippingByCep('1234', 100);
  assert.ok('error' in invalid);

  const spFree = estimateShippingByCep('01310-100', 350);
  assert.ok(!('error' in spFree));
  assert.equal(spFree.standardCost, 0);
  assert.equal(spFree.regionLabel, 'Sudeste (Entrega Rápida)');
});

test('validateCheckoutForm catches missing or malformed required fields', () => {
  const emptyAddress: ShippingAddress = {
    fullName: 'A',
    email: 'invalid',
    phone: '123',
    cpf: '111',
    cep: '12',
    street: '',
    number: '',
    complement: '',
    neighborhood: '',
    city: '',
    state: 'S',
  };
  const errors = validateCheckoutForm(emptyAddress);
  assert.ok(errors.fullName);
  assert.ok(errors.email);
  assert.ok(errors.cpf);
  assert.ok(errors.cep);
  assert.ok(errors.state);
});

test('admin metrics, customer summaries, and category stats compute accurately', () => {
  const orders: Order[] = [
    {
      id: 'SC-1001',
      customerName: 'João Silva',
      customerEmail: 'joao@email.com',
      customerPhone: '11999990000',
      city: 'São Paulo',
      state: 'SP',
      createdAt: '2026-11-10',
      status: 'Entregue',
      paymentMethod: 'pix',
      installments: 1,
      items: [],
      subtotal: 500,
      discount: 25,
      shippingCost: 0,
      total: 475,
    },
    {
      id: 'SC-1002',
      customerName: 'João Silva',
      customerEmail: 'joao@email.com',
      customerPhone: '11999990000',
      city: 'São Paulo',
      state: 'SP',
      createdAt: '2026-11-15',
      status: 'Cancelado',
      paymentMethod: 'credit_card',
      installments: 3,
      items: [],
      subtotal: 200,
      discount: 0,
      shippingCost: 24.9,
      total: 224.9,
    },
  ];

  const metrics = computeAdminMetrics(orders, sampleProducts);
  assert.equal(metrics.totalOrders, 2);
  assert.equal(metrics.totalRevenue, 475);
  assert.equal(metrics.uniqueCustomers, 1);
  assert.equal(metrics.lowStockProducts, 1); // p2 has 3 units <= 6

  const customers = computeCustomersFromOrders(orders);
  assert.equal(customers.length, 1);
  assert.equal(customers[0].ordersCount, 2);
  assert.equal(customers[0].totalSpent, 475);

  const catStats = computeCategoryStats(sampleProducts);
  const tenisStat = catStats.find((c) => c.slug === 'tenis');
  assert.equal(tenisStat?.stockUnits, 10);
});

test('getStoreTheme returns valid distinct configs for default, black_friday, and christmas', () => {
  const def = getStoreTheme('default');
  const bf = getStoreTheme('black_friday');
  const xmas = getStoreTheme('christmas');

  assert.equal(def.isDark, false);
  assert.equal(def.bannerCoupon, 'SURF10');
  assert.equal(bf.isDark, true);
  assert.equal(bf.bannerCoupon, 'BLACK15');
  assert.equal(xmas.isDark, false);
  assert.equal(xmas.bannerCoupon, 'NATAL15');
  assert.notEqual(def.heroImage, bf.heroImage);
  assert.notEqual(def.heroImage, xmas.heroImage);
  assert.notEqual(bf.heroImage, xmas.heroImage);
});

import {
  buildNfeXml,
  buildSimulationShippingQuotes,
  calculateOrderPackageDimensions,
  computeMod11CheckDigit,
  generateNfeAccessKey,
  getCfopForDestination,
  getNcmForCategory,
  maskToken,
} from './fiscalLogic';

test('fiscalLogic generates valid 44-digit NF-e access key with Mod-11 check digit', () => {
  const key = generateNfeAccessKey({
    stateCode: '35',
    yearMonth: '2611',
    cnpj: '48.912.345/0001-90',
    series: '1',
    number: 1001,
  });
  assert.equal(key.length, 44);
  assert.match(key, /^\d{44}$/);
  assert.equal(key[43], computeMod11CheckDigit(key.slice(0, 43)));
});

test('fiscalLogic maps NCM, CFOP, token masking, and builds NF-e 4.00 XML', () => {
  assert.equal(getNcmForCategory('tenis'), '64041100');
  assert.equal(getNcmForCategory('camisetas'), '61091000');
  assert.equal(getCfopForDestination('SP', 'sp'), '5102');
  assert.equal(getCfopForDestination('SP', 'RJ'), '6102');
  assert.equal(maskToken('abcdef1234567890'), 'abcd••••••••7890');

  const key = generateNfeAccessKey({
    cnpj: '48912345000190',
    series: '1',
    number: 1002,
  });
  const xml = buildNfeXml({
    invoiceNumber: '1002',
    series: '1',
    accessKey: key,
    protocol: '135260000123456',
    environment: 'homologacao',
    issuedAt: '2026-11-17T12:00:00Z',
    emitterCnpj: '48.912.345/0001-90',
    emitterIe: '110042490114',
    emitterName: 'SURF CLUB ESPORTES LTDA',
    emitterFantasia: 'SURF CLUB',
    emitterRegime: 'Simples Nacional',
    recipientName: 'Lucas Almeida',
    recipientCpf: '123.456.789-01',
    recipientAddress: 'Av. Paulista, 1000',
    recipientCity: 'São Paulo',
    recipientState: 'SP',
    recipientCep: '01310-100',
    items: [
      {
        sku: 'SC-101',
        name: 'Tênis Court Low Leather',
        ncm: '64041100',
        cfop: '5102',
        quantity: 1,
        unitPrice: 499.9,
        totalPrice: 499.9,
      },
    ],
    subtotal: 499.9,
    discount: 24.99,
    shippingCost: 0,
    totalValue: 474.91,
    taxAmount: 72.49,
  });
  assert.ok(xml.includes('<nfeProc xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00">'));
  assert.ok(xml.includes(`<chNFe>${key}</chNFe>`));
  assert.ok(xml.includes('<cStat>100</cStat>'));
});

test('Melhor Envio package dimension and simulation quotes compute properly', () => {
  const pkg = calculateOrderPackageDimensions([
    { quantity: 2, unitPrice: 199.9 },
    { quantity: 1, unitPrice: 499.9 },
  ]);
  assert.equal(pkg.weight, 1.95);
  assert.equal(pkg.insuranceValue, 899.7);

  const quotesPaid = buildSimulationShippingQuotes('80010-000', 180, 299);
  assert.equal(quotesPaid.length, 3);
  assert.ok(quotesPaid.every((q) => q.price > 0));

  const quotesFree = buildSimulationShippingQuotes('01310-100', 400, 299);
  const pac = quotesFree.find((q) => q.name === 'PAC');
  assert.equal(pac?.price, 0);
});


