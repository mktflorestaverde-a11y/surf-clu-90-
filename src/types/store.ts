export type CategorySlug =
  | 'all'
  | 'tenis'
  | 'chinelos'
  | 'camisetas'
  | 'bermudas'
  | 'acessorios'
  | 'outlet';

export type OrderStatus = 'Pendente' | 'Em Envio' | 'Entregue' | 'Cancelado';

export type PaymentMethod = 'pix' | 'credit_card' | 'boleto';

export type SortOption = 'featured' | 'price_asc' | 'price_desc' | 'discount_desc';

export type AppView =
  | 'home'
  | 'catalog'
  | 'kit3d'
  | 'product'
  | 'checkout'
  | 'account'
  | 'admin';

export type StoreThemeId = 'default' | 'black_friday' | 'christmas';

export type AdminTab =
  | 'overview'
  | 'orders'
  | 'invoices'
  | 'products'
  | 'categories'
  | 'customers'
  | 'coupons'
  | 'integrations'
  | 'appearance';

export interface Product {
  id: string;
  sku: string;
  name: string;
  brand: string;
  category: Exclude<CategorySlug, 'all' | 'outlet'>;
  price: number;
  originalPrice?: number;
  image: string;
  imageCropClass?: string;
  colorName: string;
  colorHex: string;
  material: string;
  fit: string;
  description: string;
  details: string[];
  sizes: Record<string, number>;
  featured?: boolean;
  isOutlet?: boolean;
  soldCount: number;
}

export interface CartItem {
  productId: string;
  size: string;
  quantity: number;
}

export interface Coupon {
  id: string;
  code: string;
  type: 'percent' | 'fixed';
  value: number;
  minOrder: number;
  active: boolean;
  uses: number;
}

export interface WheelSpinHistoryItem {
  id: string;
  couponCode: string;
  discountPercent: 5 | 10 | 15;
  spunAt: string;
  applied?: boolean;
}

export interface RewardWallet {
  coins: number;
  initialSpinClaimed: boolean;
  totalEarnedCoins: number;
  history: WheelSpinHistoryItem[];
}

export interface ShippingAddress {
  fullName: string;
  email: string;
  phone: string;
  cpf: string;
  cep: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
}

export interface CustomerRecord {
  id: string;
  userId?: string;
  fullName: string;
  email: string;
  phone: string;
  cpf: string;
  cep: string;
  street: string;
  number: string;
  complement?: string;
  neighborhood?: string;
  city: string;
  state: string;
  ordersCount: number;
  totalSpent: number;
  lastOrderDate: string;
}

export interface OrderItem {
  productId: string;
  productName: string;
  brand: string;
  image: string;
  size: string;
  quantity: number;
  unitPrice: number;
  sku?: string;
  category?: Exclude<CategorySlug, 'all' | 'outlet'>;
}

export interface Order {
  id: string;
  userId?: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerCpf?: string;
  cep?: string;
  street?: string;
  number?: string;
  complement?: string;
  neighborhood?: string;
  city: string;
  state: string;
  createdAt: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  installments: number;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  shippingCost: number;
  shippingCarrier?: string;
  shippingService?: string;
  melhorEnvioOrderId?: string;
  trackingCode?: string;
  invoiceId?: string;
  invoiceNumber?: string;
  invoiceStatus?: 'Autorizada' | 'Cancelada';
  total: number;
  couponCode?: string;
}

export interface InvoiceLineItem {
  sku: string;
  name: string;
  ncm: string;
  cfop: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface InvoiceRecord {
  id: string;
  orderId: string;
  userId?: string;
  number: string;
  series: string;
  accessKey: string;
  protocol: string;
  status: 'Autorizada' | 'Cancelada';
  environment: 'homologacao' | 'producao';
  emitterCnpj: string;
  emitterName: string;
  recipientName: string;
  recipientCpf: string;
  recipientAddress: string;
  recipientCity: string;
  recipientState: string;
  recipientCep: string;
  items: InvoiceLineItem[];
  subtotal: number;
  discount: number;
  shippingCost: number;
  totalValue: number;
  taxAmount: number;
  cancelJustification?: string;
  issuedAt: string;
  cancelledAt?: string;
  xmlContent: string;
}

export interface ShippingQuoteOption {
  id: number;
  name: string;
  company: string;
  price: number;
  deliveryDays: number;
  deliveryRange: string;
  source: 'melhor_envio' | 'simulation';
}

export interface IntegrationSettingsPublic {
  melhorEnvioEnvironment: 'sandbox' | 'production';
  melhorEnvioOriginCep: string;
  melhorEnvioHasToken: boolean;
  melhorEnvioTokenMasked: string;
  fiscalCnpj: string;
  fiscalIe: string;
  fiscalRazaoSocial: string;
  fiscalNomeFantasia: string;
  fiscalRegime: 'Simples Nacional' | 'Lucro Presumido' | 'Lucro Real';
  fiscalSeries: string;
  fiscalNextNumber: number;
  fiscalEnvironment: 'homologacao' | 'producao';
  fiscalProvider: 'sefaz_proprio' | 'focus_nfe' | 'webmania' | 'nuvem_fiscal';
  fiscalHasToken: boolean;
  fiscalTokenMasked: string;
}

export interface FilterState {
  category: CategorySlug;
  brand: string;
  size: string;
  maxPrice: number | null;
  search: string;
  sort: SortOption;
}

export interface CustomerSummary {
  email: string;
  name: string;
  phone: string;
  cpf?: string;
  cep?: string;
  addressLine?: string;
  city: string;
  state: string;
  ordersCount: number;
  totalSpent: number;
  lastOrderDate: string;
}

export interface SalesDataPoint {
  label: string;
  revenue: number;
  orders: number;
}
