import type {
  Coupon,
  CustomerRecord,
  IntegrationSettingsPublic,
  InvoiceRecord,
  Order,
  OrderStatus,
  Product,
  RewardWallet,
  ShippingAddress,
  ShippingQuoteOption,
  StoreThemeId,
} from '../types/store';

export interface StoreBootstrapResponse {
  products: Product[];
  orders: Order[];
  customers: CustomerRecord[];
  coupons: Coupon[];
  invoices: InvoiceRecord[];
  wallet: RewardWallet;
  storeTheme: StoreThemeId;
  integrations: IntegrationSettingsPublic;
}

async function parseJson<T>(res: Response): Promise<T> {
  const data = (await res.json()) as T & { error?: string; message?: string };
  if (!res.ok) {
    throw new Error(data.error || data.message || `Erro HTTP ${res.status}`);
  }
  return data;
}

export async function fetchStoreState(): Promise<StoreBootstrapResponse> {
  const res = await fetch('/api/store/state');
  return parseJson<StoreBootstrapResponse>(res);
}

export async function saveStoreThemeApi(storeTheme: StoreThemeId): Promise<void> {
  const res = await fetch('/api/store/theme', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ storeTheme }),
  });
  await parseJson(res);
}

export async function saveProductApi(product: Product): Promise<Product[]> {
  const res = await fetch('/api/store/products', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(product),
  });
  const data = await parseJson<{ products: Product[] }>(res);
  return data.products;
}

export async function deleteProductApi(productId: string): Promise<Product[]> {
  const res = await fetch(`/api/store/products/${encodeURIComponent(productId)}`, {
    method: 'DELETE',
  });
  const data = await parseJson<{ products: Product[] }>(res);
  return data.products;
}

export async function spinPrizeWheelApi(): Promise<{
  winningIndex: number;
  discountPercent: 5 | 10 | 15;
  coupon: Coupon;
  coupons: Coupon[];
  wallet: RewardWallet;
}> {
  const res = await fetch('/api/store/wheel/spin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  return parseJson(res);
}

export async function createOrderApi(payload: {
  order: Order;
  address: ShippingAddress;
  userId?: string;
}): Promise<{
  order: Order;
  customer: CustomerRecord;
  products: Product[];
  coupons: Coupon[];
  customers: CustomerRecord[];
  wallet: RewardWallet;
  coinsEarned: number;
}> {
  const res = await fetch('/api/store/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJson(res);
}

export async function updateOrderApi(
  orderId: string,
  patch: { status?: OrderStatus; trackingCode?: string }
): Promise<Order> {
  const res = await fetch(`/api/store/orders/${encodeURIComponent(orderId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  const data = await parseJson<{ order: Order }>(res);
  return data.order;
}

export async function saveCustomerProfileApi(
  customer: Partial<CustomerRecord>
): Promise<{ customer: CustomerRecord; customers: CustomerRecord[] }> {
  const res = await fetch('/api/store/customers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(customer),
  });
  return parseJson(res);
}

export async function createCouponApi(coupon: Coupon): Promise<Coupon[]> {
  const res = await fetch('/api/store/coupons', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(coupon),
  });
  const data = await parseJson<{ coupons: Coupon[] }>(res);
  return data.coupons;
}

export async function toggleCouponApi(couponId: string): Promise<Coupon[]> {
  const res = await fetch(`/api/store/coupons/${encodeURIComponent(couponId)}`, {
    method: 'PATCH',
  });
  const data = await parseJson<{ coupons: Coupon[] }>(res);
  return data.coupons;
}

export async function deleteCouponApi(couponId: string): Promise<Coupon[]> {
  const res = await fetch(`/api/store/coupons/${encodeURIComponent(couponId)}`, {
    method: 'DELETE',
  });
  const data = await parseJson<{ coupons: Coupon[] }>(res);
  return data.coupons;
}

export async function saveIntegrationsApi(payload: {
  melhorEnvioEnvironment: 'sandbox' | 'production';
  melhorEnvioOriginCep: string;
  melhorEnvioToken?: string;
  clearMelhorEnvioToken?: boolean;
  fiscalCnpj: string;
  fiscalIe: string;
  fiscalRazaoSocial: string;
  fiscalNomeFantasia: string;
  fiscalRegime: 'Simples Nacional' | 'Lucro Presumido' | 'Lucro Real';
  fiscalSeries: string;
  fiscalNextNumber: number;
  fiscalEnvironment: 'homologacao' | 'producao';
  fiscalProvider: 'sefaz_proprio' | 'focus_nfe' | 'webmania' | 'nuvem_fiscal';
  fiscalToken?: string;
  clearFiscalToken?: boolean;
}): Promise<IntegrationSettingsPublic> {
  const res = await fetch('/api/integrations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJson<{ integrations: IntegrationSettingsPublic }>(res);
  return data.integrations;
}

export async function testMelhorEnvioApi(payload?: {
  tokenOverride?: string;
  environmentOverride?: 'sandbox' | 'production';
}): Promise<{ ok: boolean; mode: 'live' | 'simulation'; message: string }> {
  const res = await fetch('/api/melhor-envio/test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload ?? {}),
  });
  return parseJson(res);
}

export async function quoteMelhorEnvioApi(payload: {
  destinationCep: string;
  subtotal: number;
  items?: Array<{ quantity: number; unitPrice: number }>;
}): Promise<{
  quotes: ShippingQuoteOption[];
  source: 'melhor_envio' | 'simulation';
}> {
  const res = await fetch('/api/melhor-envio/quote', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJson(res);
}

export async function generateMelhorEnvioShipmentApi(orderId: string): Promise<{
  order: Order;
  mode: 'melhor_envio' | 'simulation';
}> {
  const res = await fetch('/api/melhor-envio/shipment', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderId }),
  });
  return parseJson(res);
}

export async function emitNfeApi(orderId: string): Promise<{
  invoice: InvoiceRecord;
  order: Order;
  integrations: IntegrationSettingsPublic;
}> {
  const res = await fetch('/api/nfe/emit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderId }),
  });
  return parseJson(res);
}

export async function cancelNfeApi(
  invoiceId: string,
  justification: string
): Promise<{ invoice: InvoiceRecord; order: Order | null }> {
  const res = await fetch(`/api/nfe/${encodeURIComponent(invoiceId)}/cancel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ justification }),
  });
  return parseJson(res);
}
