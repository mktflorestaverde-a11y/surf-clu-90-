import React, { useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Check,
  Edit3,
  FileText,
  Layers,
  LayoutDashboard,
  Menu,
  Package,
  Palette,
  Plug,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { SALES_SERIES_30D, SALES_SERIES_7D, STORE_MEDIA } from '../data/seedData';
import type {
  AdminTab,
  CategorySlug,
  Coupon,
  CustomerRecord,
  IntegrationSettingsPublic,
  InvoiceRecord,
  Order,
  OrderStatus,
  Product,
  StoreThemeId,
} from '../types/store';
import {
  computeAdminMetrics,
  computeCategoryStats,
  computeCustomersFromOrders,
  formatBRL,
  getCategoryLabel,
  getTotalStock,
} from '../utils/storeLogic';
import { STORE_THEMES } from '../utils/storeTheme';
import { AdminIntegrationsTab } from './AdminIntegrationsTab';
import { AdminInvoicesTab } from './AdminInvoicesTab';
import { DanfeModal } from './DanfeModal';
import { ProductImage } from './ProductImage';
import { SalesChart } from './SalesChart';
import { SurfClubLogo } from './SurfClubLogo';

interface AdminViewProps {
  products: Product[];
  orders: Order[];
  customers: CustomerRecord[];
  coupons: Coupon[];
  invoices: InvoiceRecord[];
  integrations: IntegrationSettingsPublic;
  storeTheme: StoreThemeId;
  onChangeStoreTheme: (themeId: StoreThemeId) => void;
  onBackToStore: () => void;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => void;
  onGenerateShipment: (orderId: string) => Promise<void>;
  onEmitInvoice: (orderId: string) => Promise<InvoiceRecord>;
  onCancelInvoice: (invoiceId: string, justification: string) => Promise<void>;
  onSaveIntegrations: (payload: {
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
  }) => Promise<void>;
  onSaveProduct: (product: Product, isNew: boolean) => void;
  onDeleteProduct: (productId: string) => void;
  onCreateCoupon: (coupon: Omit<Coupon, 'id' | 'uses'>) => void;
  onToggleCoupon: (couponId: string) => void;
  onDeleteCoupon: (couponId: string) => void;
}

const IMAGE_CHOICES: { label: string; url: string }[] = [
  { label: 'Tênis Court Preto/Branco', url: STORE_MEDIA.sneakerCourtBW },
  { label: 'Tênis Stride Runner Marinho', url: STORE_MEDIA.sneakerRunnerNavy },
  { label: 'Tênis Suede Areia', url: STORE_MEDIA.sneakerSandSuede },
  { label: 'Chinelo Ergonômico Preto', url: STORE_MEDIA.flipflopBlack },
  { label: 'Camiseta Carvão Heavy', url: STORE_MEDIA.teeCharcoal },
  { label: 'Camiseta Off-White Boxy', url: STORE_MEDIA.teeOffwhite },
  { label: 'Bermuda Performance Marinho', url: STORE_MEDIA.shortsBoardNavy },
  { label: 'Bermuda Chino Pedra', url: STORE_MEDIA.shortsWalkStone },
  { label: 'Boné 5-Panel Marinho', url: STORE_MEDIA.capNavy },
  { label: 'Mochila Esportiva Preta', url: STORE_MEDIA.backpackRolltop },
];

export const AdminView: React.FC<AdminViewProps> = ({
  products,
  orders,
  customers: dbCustomers,
  coupons,
  invoices,
  integrations,
  storeTheme,
  onChangeStoreTheme,
  onBackToStore,
  onUpdateOrderStatus,
  onGenerateShipment,
  onEmitInvoice,
  onCancelInvoice,
  onSaveIntegrations,
  onSaveProduct,
  onDeleteProduct,
  onCreateCoupon,
  onToggleCoupon,
  onDeleteCoupon,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [chartPeriod, setChartPeriod] = useState<'7d' | '30d'>('30d');

  // Orders filtering & fiscal/shipping actions
  const [orderStatusFilter, setOrderStatusFilter] = useState<OrderStatus | 'Todos'>('Todos');
  const [orderSearch, setOrderSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [selectedDanfeInvoice, setSelectedDanfeInvoice] = useState<InvoiceRecord | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);

  // Products CRUD
  const [productSearch, setProductSearch] = useState('');
  const [productCatFilter, setProductCatFilter] = useState<CategorySlug>('all');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isNewProduct, setIsNewProduct] = useState(false);
  const [productFormError, setProductFormError] = useState<string | null>(null);

  // Coupon form
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponType, setNewCouponType] = useState<'percent' | 'fixed'>('percent');
  const [newCouponValue, setNewCouponValue] = useState('10');
  const [newCouponMin, setNewCouponMin] = useState('150');
  const [couponFormError, setCouponFormError] = useState<string | null>(null);

  const metrics = computeAdminMetrics(orders, products);
  const derivedCustomers = computeCustomersFromOrders(orders);
  const customerRows = dbCustomers.length > 0 ? dbCustomers : derivedCustomers.map((c, i) => ({
    id: `cust-derived-${i}`,
    fullName: c.name,
    email: c.email,
    phone: c.phone,
    cpf: c.cpf || '—',
    cep: c.cep || '—',
    street: c.addressLine || '—',
    number: '',
    city: c.city,
    state: c.state,
    ordersCount: c.ordersCount,
    totalSpent: c.totalSpent,
    lastOrderDate: c.lastOrderDate,
  }));
  const categoryStats = computeCategoryStats(products);
  const topProducts = [...products].sort((a, b) => b.soldCount - a.soldCount).slice(0, 4);

  const handleOrderGenerateShipment = async (orderId: string) => {
    setBusyOrderId(orderId);
    try {
      await onGenerateShipment(orderId);
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleOrderEmitInvoice = async (orderId: string) => {
    setBusyOrderId(orderId);
    try {
      const inv = await onEmitInvoice(orderId);
      setSelectedDanfeInvoice(inv);
    } finally {
      setBusyOrderId(null);
    }
  };

  const filteredOrders = orders.filter((o) => {
    if (orderStatusFilter !== 'Todos' && o.status !== orderStatusFilter) return false;
    const q = orderSearch.trim().toLowerCase();
    if (q) {
      return (
        o.id.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerEmail.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const filteredAdminProducts = products.filter((p) => {
    if (productCatFilter !== 'all' && p.category !== productCatFilter) return false;
    const q = productSearch.trim().toLowerCase();
    if (q) {
      return (
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const openNewProductModal = () => {
    setIsNewProduct(true);
    setProductFormError(null);
    setEditingProduct({
      id: `sc-${Date.now()}`,
      sku: `SC-${Math.floor(600 + Math.random() * 300)}`,
      name: '',
      brand: 'Under Armour',
      category: 'camisetas',
      price: 169.9,
      originalPrice: undefined,
      image: STORE_MEDIA.teeOffwhite,
      colorName: 'Marinho',
      colorHex: '#0A1D37',
      material: '100% Algodão penteado 240g/m²',
      fit: 'Modelagem atlética',
      description: 'Peça desenvolvida para performance esportiva e conforto no uso diário.',
      details: ['Acabamento reforçado', 'Garantia oficial SURF CLUB'],
      sizes: { P: 5, M: 8, G: 6, GG: 4 },
      featured: false,
      soldCount: 0,
    });
  };

  const openEditProductModal = (product: Product) => {
    setIsNewProduct(false);
    setProductFormError(null);
    setEditingProduct({ ...product, sizes: { ...product.sizes } });
  };

  const handleSaveProductSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    if (editingProduct.name.trim().length < 3) {
      setProductFormError('Informe o nome do produto.');
      return;
    }
    if (editingProduct.price <= 0) {
      setProductFormError('O preço deve ser maior que zero.');
      return;
    }
    onSaveProduct(editingProduct, isNewProduct);
    setEditingProduct(null);
  };

  const handleCreateCouponSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = newCouponCode.trim().toUpperCase();
    const value = Number(newCouponValue);
    const minOrder = Number(newCouponMin);

    if (code.length < 3) {
      setCouponFormError('Código deve ter ao menos 3 caracteres.');
      return;
    }
    if (Number.isNaN(value) || value <= 0) {
      setCouponFormError('Informe um valor de desconto positivo.');
      return;
    }
    if (coupons.some((c) => c.code.toUpperCase() === code)) {
      setCouponFormError('Já existe um cupom com este código.');
      return;
    }

    setCouponFormError(null);
    onCreateCoupon({
      code,
      type: newCouponType,
      value,
      minOrder: Number.isNaN(minOrder) ? 0 : Math.max(0, minOrder),
      active: true,
    });
    setNewCouponCode('');
  };

  const navItems: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'orders', label: 'Pedidos', icon: <ShoppingBag className="w-4 h-4" /> },
    { id: 'invoices', label: 'Notas Fiscais', icon: <FileText className="w-4 h-4" /> },
    { id: 'products', label: 'Produtos', icon: <Package className="w-4 h-4" /> },
    { id: 'categories', label: 'Categorias', icon: <Layers className="w-4 h-4" /> },
    { id: 'customers', label: 'Clientes', icon: <Users className="w-4 h-4" /> },
    { id: 'coupons', label: 'Cupons', icon: <Tag className="w-4 h-4" /> },
    { id: 'integrations', label: 'Integrações', icon: <Plug className="w-4 h-4" /> },
    { id: 'appearance', label: 'Aparência', icon: <Palette className="w-4 h-4" /> },
  ];

  const themeOrder: StoreThemeId[] = ['default', 'black_friday', 'christmas'];
  const themeSwatches: Record<
    StoreThemeId,
    { bg: string; accent: string; badge: string; label: string }
  > = {
    default: {
      bg: '#FFFFFF',
      accent: '#08182E',
      badge: '#0B63CE',
      label: 'Marinho & Cobalto',
    },
    black_friday: {
      bg: '#09090B',
      accent: '#F59E0B',
      badge: '#DC2626',
      label: 'Obsidiana & Âmbar',
    },
    christmas: {
      bg: '#FAF8F4',
      accent: '#0A231B',
      badge: '#861C24',
      label: 'Pinho, Champanhe & Bordeaux',
    },
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#08182E] text-slate-300">
      <div className="px-5 h-16 flex items-center border-b border-slate-800 shrink-0">
        <SurfClubLogo variant="light" size="sm" />
      </div>

      <nav aria-label="Menu Administrativo" className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? 'bg-[#0B63CE] text-white'
                  : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800">
        <button
          type="button"
          onClick={onBackToStore}
          className="w-full h-10 px-3 flex items-center justify-center gap-2 border border-slate-700 hover:border-slate-500 text-xs font-semibold text-slate-200 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Voltar para a Loja</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6F7F9] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-800">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-64 h-full z-10">{sidebarContent}</div>
        </div>
      )}

      {/* Workspace Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Admin Header */}
        <header className="bg-white border-b border-slate-200 px-4 sm:px-8 h-16 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Abrir menu administrativo"
              className="lg:hidden w-10 h-10 -ml-2 flex items-center justify-center text-slate-700 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-xs text-slate-500 flex items-center gap-2">
              <span className="font-semibold text-slate-900">Painel Administrativo</span>
              <span aria-hidden="true">/</span>
              <span>{navItems.find((n) => n.id === activeTab)?.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={openNewProductModal}
              className="h-9 px-3.5 bg-[#0B63CE] hover:bg-[#094FA6] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Novo Produto</span>
            </button>
            <button
              type="button"
              onClick={onBackToStore}
              className="hidden sm:inline-flex h-9 px-3.5 border border-slate-300 hover:border-slate-900 text-xs font-semibold text-slate-800 items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <span>Ver Loja</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1280px] w-full mx-auto">
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-3xl font-bold text-slate-900">
                  Visão Geral da Operação
                </h1>
                <p className="text-sm text-slate-500 mt-0.5">
                  Acompanhamento consolidado de pedidos, receita e giro de estoque.
                </p>
              </div>

              {/* 4 KPI Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 p-5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Pedidos Registrados
                  </span>
                  <div className="mt-2 flex items-baseline justify-between">
                    <span className="text-2xl font-bold text-slate-900 font-mono-tabular">
                      {metrics.totalOrders}
                    </span>
                    <span className="text-xs font-medium text-amber-700">
                      {metrics.pendingOrders}{' '}
                      {metrics.pendingOrders === 1 ? 'pendente' : 'pendentes'}
                    </span>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 p-5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Faturamento Válido
                  </span>
                  <div className="mt-2 flex items-baseline justify-between">
                    <span className="text-2xl font-bold text-slate-900 font-mono-tabular">
                      {formatBRL(metrics.totalRevenue)}
                    </span>
                    <span className="text-xs font-medium text-emerald-700 font-mono-tabular">
                      +18% mês
                    </span>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 p-5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Ticket Médio
                  </span>
                  <div className="mt-2 flex items-baseline justify-between">
                    <span className="text-2xl font-bold text-slate-900 font-mono-tabular">
                      {formatBRL(metrics.averageTicket)}
                    </span>
                    <span className="text-xs text-slate-500">Por pedido</span>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 p-5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Clientes Únicos
                  </span>
                  <div className="mt-2 flex items-baseline justify-between">
                    <span className="text-2xl font-bold text-slate-900 font-mono-tabular">
                      {metrics.uniqueCustomers}
                    </span>
                    <span className="text-xs text-slate-500">
                      {metrics.lowStockProducts}{' '}
                      {metrics.lowStockProducts === 1
                        ? 'SKU estoque baixo'
                        : 'SKUs estoque baixo'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Chart + Top Selling */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <section className="lg:col-span-8 bg-white border border-slate-200 p-6">
                  <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        Vendas por Período
                      </h2>
                      <p className="text-xs text-slate-500">
                        Receita diária apurada em reais (R$)
                      </p>
                    </div>
                    <div className="inline-flex border border-slate-200 p-0.5 bg-slate-50">
                      <button
                        type="button"
                        onClick={() => setChartPeriod('7d')}
                        className={`px-3 py-1.5 text-xs font-semibold transition-colors ${
                          chartPeriod === '7d'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600'
                        }`}
                      >
                        7 dias
                      </button>
                      <button
                        type="button"
                        onClick={() => setChartPeriod('30d')}
                        className={`px-3 py-1.5 text-xs font-semibold transition-colors ${
                          chartPeriod === '30d'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600'
                        }`}
                      >
                        30 dias
                      </button>
                    </div>
                  </div>
                  <SalesChart
                    data={chartPeriod === '7d' ? SALES_SERIES_7D : SALES_SERIES_30D}
                  />
                </section>

                <section className="lg:col-span-4 bg-white border border-slate-200 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-base font-bold text-slate-900">
                      Produtos Mais Vendidos
                    </h2>
                    <BarChart3 className="w-4 h-4 text-slate-400" aria-hidden="true" />
                  </div>
                  <div className="divide-y divide-slate-100">
                    {topProducts.map((p) => (
                      <div key={p.id} className="py-3 flex items-center gap-3">
                        <div className="w-12 h-10 bg-[#EFF1F5] border border-slate-200 shrink-0">
                          <ProductImage
                            src={p.image}
                            alt={p.name}
                            containerClassName="w-full h-full"
                            className={p.imageCropClass}
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-slate-900 truncate">
                            {p.name}
                          </p>
                          <p className="text-[11px] text-slate-500 font-mono-tabular">
                            {formatBRL(p.price)} · {p.soldCount} vendas
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              {/* Recent Orders + Quick Actions */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <section className="lg:col-span-8 bg-white border border-slate-200 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-base font-bold text-slate-900">
                      Últimos Pedidos
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('orders')}
                      className="text-xs font-semibold text-[#0B63CE] hover:underline"
                    >
                      Ver todos os pedidos
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500 uppercase">
                          <th className="py-2.5 pr-4">Pedido</th>
                          <th className="py-2.5 pr-4">Cliente</th>
                          <th className="py-2.5 pr-4 text-right">Valor</th>
                          <th className="py-2.5">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {orders.slice(0, 5).map((order) => (
                          <tr key={order.id} className="hover:bg-slate-50">
                            <td className="py-3 pr-4 font-mono-tabular font-semibold text-slate-900 whitespace-nowrap">
                              #{order.id}
                            </td>
                            <td className="py-3 pr-4 text-slate-700">{order.customerName}</td>
                            <td className="py-3 pr-4 text-right font-mono-tabular font-semibold text-slate-900">
                              {formatBRL(order.total)}
                            </td>
                            <td className="py-3">
                              <select
                                aria-label={`Alterar status do pedido ${order.id}`}
                                value={order.status}
                                onChange={(e) =>
                                  onUpdateOrderStatus(order.id, e.target.value as OrderStatus)
                                }
                                className="h-8 px-2 border border-slate-300 bg-white text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0B63CE]"
                              >
                                <option value="Pendente">Pendente</option>
                                <option value="Em Envio">Em Envio</option>
                                <option value="Entregue">Entregue</option>
                                <option value="Cancelado">Cancelado</option>
                              </select>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="lg:col-span-4 bg-white border border-slate-200 p-6">
                  <h2 className="text-base font-bold text-slate-900 mb-4">
                    Ações Rápidas
                  </h2>
                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={openNewProductModal}
                      className="w-full h-10 px-4 border border-slate-200 hover:border-[#0B63CE] text-left text-xs font-semibold text-slate-800 flex items-center justify-between transition-colors"
                    >
                      <span>Adicionar Novo Produto</span>
                      <Plus className="w-4 h-4 text-[#0B63CE]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('orders')}
                      className="w-full h-10 px-4 border border-slate-200 hover:border-[#0B63CE] text-left text-xs font-semibold text-slate-800 flex items-center justify-between transition-colors"
                    >
                      <span>Gerenciar Pedidos Pendentes</span>
                      <ShoppingBag className="w-4 h-4 text-slate-500" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('invoices')}
                      className="w-full h-10 px-4 border border-slate-200 hover:border-[#0B63CE] text-left text-xs font-semibold text-slate-800 flex items-center justify-between transition-colors"
                    >
                      <span>Emitir Notas Fiscais (NF-e)</span>
                      <FileText className="w-4 h-4 text-[#0B63CE]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('integrations')}
                      className="w-full h-10 px-4 border border-slate-200 hover:border-[#0B63CE] text-left text-xs font-semibold text-slate-800 flex items-center justify-between transition-colors"
                    >
                      <span>Configurar API Melhor Envio</span>
                      <Plug className="w-4 h-4 text-slate-500" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('appearance')}
                      className="w-full h-10 px-4 border border-slate-200 hover:border-[#0B63CE] text-left text-xs font-semibold text-slate-800 flex items-center justify-between transition-colors"
                    >
                      <span>Alterar Estética da Loja</span>
                      <Palette className="w-4 h-4 text-[#0B63CE]" />
                    </button>
                  </div>

                  {/* Quick Storefront Aesthetic Selector inside Overview */}
                  <div className="mt-5 pt-5 border-t border-slate-100">
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Estética da Loja Ativa
                      </span>
                      <span className="text-[11px] font-mono-tabular font-semibold text-[#0B63CE]">
                        {STORE_THEMES[storeTheme].name}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {themeOrder.map((id) => {
                        const sw = themeSwatches[id];
                        const isActive = storeTheme === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => onChangeStoreTheme(id)}
                            className={`p-2 border text-left transition-colors ${
                              isActive
                                ? 'border-[#0B63CE] bg-blue-50/40'
                                : 'border-slate-200 hover:border-slate-400 bg-white'
                            }`}
                          >
                            <div className="flex items-center gap-1 mb-1.5">
                              <span
                                className="w-3 h-3 border border-slate-300"
                                style={{ backgroundColor: sw.bg }}
                              />
                              <span
                                className="w-3 h-3 border border-slate-300"
                                style={{ backgroundColor: sw.accent }}
                              />
                              <span
                                className="w-3 h-3 border border-slate-300"
                                style={{ backgroundColor: sw.badge }}
                              />
                            </div>
                            <span className="block text-[11px] font-semibold text-slate-900 leading-tight">
                              {id === 'default'
                                ? 'Padrão'
                                : id === 'black_friday'
                                  ? 'Black Friday'
                                  : 'Natalina'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* TAB 2: ORDERS */}
          {activeTab === 'orders' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-3xl font-bold text-slate-900">
                    Gestão de Pedidos
                  </h1>
                  <p className="text-sm text-slate-500">
                    Atualize o status de envio e consulte o detalhamento de cada compra.
                  </p>
                </div>

                <input
                  type="search"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Buscar por #pedido ou cliente..."
                  aria-label="Buscar pedidos"
                  className="h-10 px-3.5 w-full sm:w-72 bg-white border border-slate-300 text-sm focus:outline-none focus:border-[#0B63CE]"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(['Todos', 'Pendente', 'Em Envio', 'Entregue', 'Cancelado'] as const).map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setOrderStatusFilter(st)}
                      className={`px-3.5 py-2 text-xs font-semibold border transition-colors ${
                        orderStatusFilter === st
                          ? 'bg-[#08182E] text-white border-[#08182E]'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      {st}
                    </button>
                  )
                )}
              </div>

              <div className="bg-white border border-slate-200 overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase">
                      <th className="py-3 px-4">Pedido</th>
                      <th className="py-3 px-4">Data</th>
                      <th className="py-3 px-4">Cliente</th>
                      <th className="py-3 px-4">Envio / NF-e</th>
                      <th className="py-3 px-4 text-right">Total</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Operações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredOrders.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-slate-500">
                          Nenhum pedido corresponde aos filtros selecionados.
                        </td>
                      </tr>
                    ) : (
                      filteredOrders.map((order) => {
                        const orderInvoice = invoices.find(
                          (inv) => inv.id === order.invoiceId || inv.orderId === order.id
                        );
                        const isBusy = busyOrderId === order.id;

                        return (
                          <tr key={order.id} className="hover:bg-slate-50">
                            <td className="py-3 px-4 font-mono-tabular font-bold text-slate-900 whitespace-nowrap">
                              #{order.id}
                            </td>
                            <td className="py-3 px-4 font-mono-tabular text-slate-600">
                              {order.createdAt}
                            </td>
                            <td className="py-3 px-4">
                              <span className="block font-semibold text-slate-900">
                                {order.customerName}
                              </span>
                              <span className="block text-[11px] text-slate-500">
                                {order.city}/{order.state} · {order.customerEmail}
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              <div className="space-y-1">
                                <span className="block text-[11px] font-mono-tabular text-slate-700">
                                  {order.trackingCode ? `Rastreio: ${order.trackingCode}` : 'Sem etiqueta ME'}
                                </span>
                                <span
                                  className={`inline-block px-2 py-0.5 text-[10px] font-semibold border ${
                                    orderInvoice?.status === 'Autorizada'
                                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                      : orderInvoice?.status === 'Cancelada'
                                        ? 'bg-rose-50 text-rose-800 border-rose-200'
                                        : 'bg-slate-100 text-slate-600 border-slate-200'
                                  }`}
                                >
                                  {orderInvoice
                                    ? `NF-e ${orderInvoice.number} (${orderInvoice.status})`
                                    : 'Sem NF-e'}
                                </span>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right font-mono-tabular font-bold text-slate-900">
                              {formatBRL(order.total)}
                            </td>
                            <td className="py-3 px-4">
                              <select
                                aria-label={`Status pedido ${order.id}`}
                                value={order.status}
                                onChange={(e) =>
                                  onUpdateOrderStatus(order.id, e.target.value as OrderStatus)
                                }
                                className="h-8 px-2 border border-slate-300 bg-white text-xs font-medium"
                              >
                                <option value="Pendente">Pendente</option>
                                <option value="Em Envio">Em Envio</option>
                                <option value="Entregue">Entregue</option>
                                <option value="Cancelado">Cancelado</option>
                              </select>
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-2">
                                {!order.trackingCode && order.status !== 'Cancelado' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleOrderGenerateShipment(order.id)}
                                    className="h-7 px-2.5 border border-slate-300 hover:border-[#0B63CE] text-[11px] font-semibold text-slate-800 inline-flex items-center gap-1"
                                  >
                                    <Truck className="w-3 h-3" aria-hidden="true" />
                                    <span>Etiqueta</span>
                                  </button>
                                )}
                                {orderInvoice ? (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedDanfeInvoice(orderInvoice)}
                                    className="h-7 px-2.5 bg-[#08182E] text-white text-[11px] font-semibold inline-flex items-center gap-1"
                                  >
                                    <FileText className="w-3 h-3" aria-hidden="true" />
                                    <span>DANFE</span>
                                  </button>
                                ) : (
                                  order.status !== 'Cancelado' && (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => void handleOrderEmitInvoice(order.id)}
                                      className="h-7 px-2.5 bg-[#0B63CE] hover:bg-[#094FA6] text-white text-[11px] font-semibold inline-flex items-center gap-1"
                                    >
                                      <FileText className="w-3 h-3" aria-hidden="true" />
                                      <span>Emitir NF-e</span>
                                    </button>
                                  )
                                )}
                                <button
                                  type="button"
                                  onClick={() => setSelectedOrder(order)}
                                  className="text-xs font-semibold text-[#0B63CE] hover:underline ml-1"
                                >
                                  Detalhes
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB: INVOICES (NF-e) */}
          {activeTab === 'invoices' && (
            <AdminInvoicesTab
              invoices={invoices}
              orders={orders}
              integrations={integrations}
              onEmitInvoice={onEmitInvoice}
              onOpenDanfe={(inv) => setSelectedDanfeInvoice(inv)}
              onGoToIntegrations={() => setActiveTab('integrations')}
            />
          )}

          {/* TAB 3: PRODUCTS */}
          {activeTab === 'products' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-3xl font-bold text-slate-900">
                    Catálogo de Produtos ({products.length})
                  </h1>
                  <p className="text-sm text-slate-500">
                    Adicione novos itens, ajuste preços ou atualize o estoque por grade.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <input
                    type="search"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="Buscar produto ou SKU..."
                    aria-label="Buscar produto no catálogo administrativo"
                    className="h-10 px-3 bg-white border border-slate-300 text-sm focus:outline-none focus:border-[#0B63CE]"
                  />
                  <select
                    aria-label="Filtrar produtos por categoria"
                    value={productCatFilter}
                    onChange={(e) => setProductCatFilter(e.target.value as CategorySlug)}
                    className="h-10 px-3 bg-white border border-slate-300 text-xs font-medium"
                  >
                    <option value="all">Todas Categorias</option>
                    <option value="tenis">Tênis</option>
                    <option value="chinelos">Chinelos</option>
                    <option value="camisetas">Camisetas</option>
                    <option value="bermudas">Bermudas</option>
                    <option value="acessorios">Acessórios</option>
                  </select>
                </div>
              </div>

              <div className="bg-white border border-slate-200 overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase">
                      <th className="py-3 px-4">Produto</th>
                      <th className="py-3 px-4">SKU</th>
                      <th className="py-3 px-4">Categoria</th>
                      <th className="py-3 px-4 text-right">Preço</th>
                      <th className="py-3 px-4 text-right">Estoque</th>
                      <th className="py-3 px-4">Situação</th>
                      <th className="py-3 px-4 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredAdminProducts.map((p) => {
                      const totalStock = getTotalStock(p);
                      return (
                        <tr key={p.id} className="hover:bg-slate-50">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-12 h-9 bg-[#EFF1F5] border border-slate-200 shrink-0">
                                <ProductImage
                                  src={p.image}
                                  alt={p.name}
                                  containerClassName="w-full h-full"
                                  className={p.imageCropClass}
                                />
                              </div>
                              <div>
                                <span className="block font-semibold text-slate-900">
                                  {p.name}
                                </span>
                                <span className="block text-[11px] text-slate-500">
                                  {p.brand} · {p.colorName}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 font-mono-tabular text-slate-600">{p.sku}</td>
                          <td className="py-3 px-4 text-slate-700">
                            {getCategoryLabel(p.category)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-slate-900">
                            {formatBRL(p.price)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono-tabular text-slate-800">
                            {totalStock} un.
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-block px-2 py-0.5 text-[11px] font-semibold border ${
                                totalStock === 0
                                  ? 'bg-rose-50 text-rose-800 border-rose-200'
                                  : totalStock <= 6
                                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                                    : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              }`}
                            >
                              {totalStock === 0
                                ? 'Esgotado'
                                : totalStock <= 6
                                  ? 'Baixo Estoque'
                                  : 'Ativo'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openEditProductModal(p)}
                                aria-label={`Editar ${p.name}`}
                                className="p-1.5 text-slate-600 hover:text-[#0B63CE]"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteProduct(p.id)}
                                aria-label={`Excluir ${p.name}`}
                                className="p-1.5 text-slate-500 hover:text-rose-600"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: CATEGORIES */}
          {activeTab === 'categories' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-3xl font-bold text-slate-900">
                  Desempenho por Categoria
                </h1>
                <p className="text-sm text-slate-500">
                  Distribuição de SKUs, unidades em estoque e volume vendido por departamento.
                </p>
              </div>

              <div className="bg-white border border-slate-200 overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase">
                      <th className="py-3 px-4">Departamento</th>
                      <th className="py-3 px-4 text-right">Produtos Ativos</th>
                      <th className="py-3 px-4 text-right">Unidades em Estoque</th>
                      <th className="py-3 px-4 text-right">Unidades Vendidas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {categoryStats.map((cat) => (
                      <tr key={cat.slug} className="hover:bg-slate-50">
                        <td className="py-3.5 px-4 font-semibold text-slate-900">{cat.label}</td>
                        <td className="py-3.5 px-4 text-right font-mono-tabular">
                          {cat.productCount}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono-tabular">
                          {cat.stockUnits}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono-tabular font-semibold text-[#0B63CE]">
                          {cat.soldUnits}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 5: CUSTOMERS */}
          {activeTab === 'customers' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-3xl font-bold text-slate-900">
                  Base de Clientes ({customerRows.length})
                </h1>
                <p className="text-sm text-slate-500">
                  Registros persistidos com CPF, endereço de entrega e histórico financeiro na SURF CLUB.
                </p>
              </div>

              <div className="bg-white border border-slate-200 overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase">
                      <th className="py-3 px-4">Cliente</th>
                      <th className="py-3 px-4">CPF / Contato</th>
                      <th className="py-3 px-4">Endereço / CEP</th>
                      <th className="py-3 px-4 text-right">Pedidos</th>
                      <th className="py-3 px-4 text-right">Total Gasto</th>
                      <th className="py-3 px-4 text-right">Último Pedido</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {customerRows.map((c) => (
                      <tr key={c.email} className="hover:bg-slate-50">
                        <td className="py-3 px-4">
                          <span className="block font-semibold text-slate-900">{c.fullName}</span>
                          <span className="block text-[11px] text-slate-500">{c.email}</span>
                        </td>
                        <td className="py-3 px-4 font-mono-tabular text-slate-700">
                          <span className="block">{c.cpf || '—'}</span>
                          <span className="block text-[11px] text-slate-500">{c.phone}</span>
                        </td>
                        <td className="py-3 px-4 text-slate-700">
                          <span className="block">
                            {c.street ? `${c.street}, ${c.number}` : `${c.city} / ${c.state}`}
                          </span>
                          <span className="block text-[11px] font-mono-tabular text-slate-500">
                            {c.city} / {c.state} · CEP {c.cep || '—'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular">{c.ordersCount}</td>
                        <td className="py-3 px-4 text-right font-mono-tabular font-bold text-slate-900">
                          {formatBRL(c.totalSpent)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular text-slate-600">
                          {c.lastOrderDate}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 6: COUPONS */}
          {activeTab === 'coupons' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-3xl font-bold text-slate-900">
                  Cupons de Desconto
                </h1>
                <p className="text-sm text-slate-500">
                  Cupons ativos aqui funcionam imediatamente na sacola e checkout da loja.
                </p>
              </div>

              <form
                onSubmit={handleCreateCouponSubmit}
                className="bg-white border border-slate-200 p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
              >
                <div>
                  <label htmlFor="cp-code" className="block text-xs font-semibold text-slate-700 mb-1">
                    Código
                  </label>
                  <input
                    id="cp-code"
                    type="text"
                    value={newCouponCode}
                    onChange={(e) => setNewCouponCode(e.target.value.toUpperCase())}
                    placeholder="EX: ONDA20"
                    className="w-full h-10 px-3 border border-slate-300 text-xs font-mono-tabular uppercase focus:outline-none focus:border-[#0B63CE]"
                  />
                </div>
                <div>
                  <label htmlFor="cp-type" className="block text-xs font-semibold text-slate-700 mb-1">
                    Tipo
                  </label>
                  <select
                    id="cp-type"
                    value={newCouponType}
                    onChange={(e) => setNewCouponType(e.target.value as 'percent' | 'fixed')}
                    className="w-full h-10 px-3 border border-slate-300 text-xs bg-white"
                  >
                    <option value="percent">Percentual (%)</option>
                    <option value="fixed">Valor Fixo (R$)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="cp-val" className="block text-xs font-semibold text-slate-700 mb-1">
                    Valor
                  </label>
                  <input
                    id="cp-val"
                    type="number"
                    min="1"
                    value={newCouponValue}
                    onChange={(e) => setNewCouponValue(e.target.value)}
                    className="w-full h-10 px-3 border border-slate-300 text-xs font-mono-tabular"
                  />
                </div>
                <div>
                  <label htmlFor="cp-min" className="block text-xs font-semibold text-slate-700 mb-1">
                    Mínimo (R$)
                  </label>
                  <input
                    id="cp-min"
                    type="number"
                    min="0"
                    value={newCouponMin}
                    onChange={(e) => setNewCouponMin(e.target.value)}
                    className="w-full h-10 px-3 border border-slate-300 text-xs font-mono-tabular"
                  />
                </div>
                <button
                  type="submit"
                  className="h-10 px-4 bg-[#0B63CE] hover:bg-[#094FA6] text-white text-xs font-semibold uppercase tracking-wide"
                >
                  Criar Cupom
                </button>
                {couponFormError && (
                  <p className="sm:col-span-5 text-xs text-rose-600 font-medium">
                    {couponFormError}
                  </p>
                )}
              </form>

              <div className="bg-white border border-slate-200 overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase">
                      <th className="py-3 px-4">Código</th>
                      <th className="py-3 px-4">Benefício</th>
                      <th className="py-3 px-4 text-right">Pedido Mínimo</th>
                      <th className="py-3 px-4 text-right">Usos</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {coupons.map((cp) => (
                      <tr key={cp.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono-tabular font-bold text-slate-900">
                          {cp.code}
                        </td>
                        <td className="py-3 px-4 font-mono-tabular text-slate-700">
                          {cp.type === 'percent' ? `${cp.value}% OFF` : `${formatBRL(cp.value)} OFF`}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular text-slate-700">
                          {formatBRL(cp.minOrder)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular text-slate-700">
                          {cp.uses}
                        </td>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => onToggleCoupon(cp.id)}
                            className={`px-2.5 py-1 text-[11px] font-semibold border ${
                              cp.active
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border-slate-200'
                            }`}
                          >
                            {cp.active ? 'Ativo' : 'Pausado'}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onDeleteCoupon(cp.id)}
                            aria-label={`Remover cupom ${cp.code}`}
                            className="p-1.5 text-slate-500 hover:text-rose-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 7: APPEARANCE / SEASONAL THEMES */}
          {activeTab === 'appearance' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h1 className="font-display text-3xl font-bold text-slate-900">
                    Aparência & Campanhas Sazonais
                  </h1>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Altere a estética completa da loja pública (paleta, banners, cabeçalho e chamadas editoriais) diretamente por aqui.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onBackToStore}
                  className="h-10 px-5 bg-[#08182E] hover:bg-[#0B63CE] text-white text-xs font-semibold uppercase tracking-wide transition-colors shrink-0"
                >
                  Visualizar na Loja
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {themeOrder.map((id) => {
                  const cfg = STORE_THEMES[id];
                  const sw = themeSwatches[id];
                  const isActive = storeTheme === id;

                  return (
                    <article
                      key={id}
                      className={`bg-white border flex flex-col transition-colors ${
                        isActive ? 'border-[#0B63CE] ring-1 ring-[#0B63CE]' : 'border-slate-200'
                      }`}
                    >
                      {/* Visual Mini Storefront Preview */}
                      <div className="border-b border-slate-200">
                        <div className="aspect-[16/7] w-full bg-slate-900 overflow-hidden">
                          <img
                            src={cfg.heroImage}
                            alt={cfg.heroImageAlt}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="p-5" style={{ backgroundColor: sw.bg }}>
                          <div className="flex items-center justify-between mb-3">
                            <span
                              className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5"
                              style={{
                                backgroundColor: sw.badge,
                                color: '#FFFFFF',
                              }}
                            >
                              {cfg.bannerCoupon}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span
                                className="w-4 h-4 border border-slate-400/50"
                                title="Fundo principal"
                                style={{ backgroundColor: sw.bg }}
                              />
                              <span
                                className="w-4 h-4 border border-slate-400/50"
                                title="Cor primária"
                                style={{ backgroundColor: sw.accent }}
                              />
                              <span
                                className="w-4 h-4 border border-slate-400/50"
                                title="Destaque promocional"
                                style={{ backgroundColor: sw.badge }}
                              />
                            </div>
                          </div>

                          <p
                            className={`text-[11px] font-semibold uppercase tracking-widest mb-1 ${
                              cfg.isDark ? 'text-amber-400' : 'text-slate-500'
                            }`}
                          >
                            {cfg.heroKicker}
                          </p>
                          <h2
                            className={`font-display text-2xl font-bold leading-tight mb-3 ${
                              cfg.isDark ? 'text-white' : 'text-slate-900'
                            }`}
                          >
                            {cfg.heroTitle}
                          </h2>
                          <div
                            className="inline-flex items-center px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide"
                            style={{
                              backgroundColor: sw.accent,
                              color: cfg.isDark ? '#09090B' : '#FFFFFF',
                            }}
                          >
                            {cfg.heroPrimaryCta}
                          </div>
                        </div>
                      </div>

                      {/* Details & Controls */}
                      <div className="p-5 flex-1 flex flex-col justify-between gap-5">
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <h3 className="text-base font-bold text-slate-900">
                              {cfg.name}
                            </h3>
                            <span className="text-[11px] font-mono-tabular text-slate-500">
                              {sw.label}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed mb-4">
                            {cfg.subtitle}
                          </p>

                          <div className="bg-[#F6F7F9] border border-slate-200 p-3 space-y-1.5 text-xs">
                            <div className="flex justify-between">
                              <span className="text-slate-500">Cupom da barra</span>
                              <span className="font-mono-tabular font-bold text-slate-900">
                                {cfg.bannerCoupon}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-500">Modo de contraste</span>
                              <span className="font-medium text-slate-800">
                                {cfg.isDark ? 'Escuro (Dark Mode)' : 'Claro Editorial'}
                              </span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onChangeStoreTheme(id)}
                          aria-pressed={isActive}
                          className={`w-full h-10 px-4 text-xs font-semibold uppercase tracking-wide inline-flex items-center justify-center gap-2 transition-colors ${
                            isActive
                              ? 'bg-[#08182E] text-white cursor-default'
                              : 'bg-[#0B63CE] hover:bg-[#094FA6] text-white'
                          }`}
                        >
                          {isActive ? (
                            <>
                              <Check className="w-4 h-4" aria-hidden="true" />
                              <span>Estética Ativa</span>
                            </>
                          ) : (
                            <span>Ativar Estética</span>
                          )}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}
          {/* TAB: INTEGRATIONS (MELHOR ENVIO + NF-e) */}
          {activeTab === 'integrations' && (
            <AdminIntegrationsTab
              integrations={integrations}
              onSaveIntegrations={onSaveIntegrations}
            />
          )}
        </main>
      </div>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60"
          role="dialog"
          aria-modal="true"
          aria-label={`Detalhes do pedido ${selectedOrder.id}`}
        >
          <div className="bg-white w-full max-w-lg border border-slate-200 shadow-2xl p-6">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
              <h3 className="font-display text-2xl font-bold text-slate-900">
                Pedido #{selectedOrder.id}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Fechar detalhes do pedido"
                className="w-9 h-9 flex items-center justify-center text-slate-500 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-1.5 text-xs text-slate-700 mb-4">
              <p>
                <strong>Cliente:</strong> {selectedOrder.customerName} ({selectedOrder.customerEmail})
              </p>
              <p>
                <strong>CPF:</strong>{' '}
                <span className="font-mono-tabular">{selectedOrder.customerCpf || 'Não informado'}</span> ·{' '}
                <strong>Telefone:</strong> {selectedOrder.customerPhone}
              </p>
              <p>
                <strong>Entrega:</strong>{' '}
                {selectedOrder.street
                  ? `${selectedOrder.street}, ${selectedOrder.number}${selectedOrder.complement ? ` (${selectedOrder.complement})` : ''} — `
                  : ''}
                {selectedOrder.city} / {selectedOrder.state}{' '}
                {selectedOrder.cep ? `· CEP ${selectedOrder.cep}` : ''}
              </p>
              {selectedOrder.trackingCode && (
                <p>
                  <strong>Rastreio Melhor Envio:</strong>{' '}
                  <span className="font-mono-tabular">{selectedOrder.trackingCode}</span>
                </p>
              )}
            </div>
            <div className="border-t border-b border-slate-200 py-3 space-y-2 mb-4">
              {selectedOrder.items.map((item, idx) => (
                <div key={idx} className="flex justify-between text-xs">
                  <span>
                    {item.quantity}x {item.productName} (Tam. {item.size})
                  </span>
                  <span className="font-mono-tabular font-semibold">
                    {formatBRL(item.unitPrice * item.quantity)}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex justify-between text-sm font-bold text-slate-900 mb-4">
              <span>Total</span>
              <span className="font-mono-tabular">{formatBRL(selectedOrder.total)}</span>
            </div>
            <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-200">
              {!selectedOrder.trackingCode && selectedOrder.status !== 'Cancelado' && (
                <button
                  type="button"
                  onClick={() => void handleOrderGenerateShipment(selectedOrder.id)}
                  className="h-9 px-3.5 border border-slate-300 hover:border-[#0B63CE] text-xs font-semibold text-slate-800"
                >
                  Gerar Etiqueta Melhor Envio
                </button>
              )}
              {!selectedOrder.invoiceId && selectedOrder.status !== 'Cancelado' && (
                <button
                  type="button"
                  onClick={() => {
                    const id = selectedOrder.id;
                    setSelectedOrder(null);
                    void handleOrderEmitInvoice(id);
                  }}
                  className="h-9 px-4 bg-[#0B63CE] hover:bg-[#094FA6] text-white text-xs font-semibold uppercase"
                >
                  Emitir NF-e
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* DANFE / NF-e Modal */}
      <DanfeModal
        invoice={selectedDanfeInvoice}
        onClose={() => setSelectedDanfeInvoice(null)}
        onCancelInvoice={async (invId, just) => {
          await onCancelInvoice(invId, just);
          setSelectedDanfeInvoice(null);
        }}
      />

      {/* Product Add/Edit Modal */}
      {editingProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60"
          role="dialog"
          aria-modal="true"
          aria-label={isNewProduct ? 'Adicionar Novo Produto' : 'Editar Produto'}
        >
          <div className="bg-white w-full max-w-xl max-h-[90vh] overflow-y-auto border border-slate-200 shadow-2xl p-6">
            <div className="flex items-center justify-between pb-3 mb-5 border-b border-slate-200">
              <h3 className="font-display text-2xl font-bold text-slate-900">
                {isNewProduct ? 'Adicionar Novo Produto' : `Editar: ${editingProduct.name}`}
              </h3>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                aria-label="Fechar formulário de produto"
                className="w-9 h-9 flex items-center justify-center text-slate-500 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProductSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="prod-name" className="block text-xs font-semibold text-slate-700 mb-1">
                    Nome do Produto *
                  </label>
                  <input
                    id="prod-name"
                    type="text"
                    value={editingProduct.name}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, name: e.target.value })
                    }
                    placeholder="Ex: Camiseta Heavyweight Marinho"
                    className="w-full h-10 px-3 border border-slate-300 text-sm focus:outline-none focus:border-[#0B63CE]"
                  />
                </div>

                <div>
                  <label htmlFor="prod-brand" className="block text-xs font-semibold text-slate-700 mb-1">
                    Marca
                  </label>
                  <input
                    id="prod-brand"
                    type="text"
                    value={editingProduct.brand}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, brand: e.target.value })
                    }
                    className="w-full h-10 px-3 border border-slate-300 text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="prod-cat" className="block text-xs font-semibold text-slate-700 mb-1">
                    Categoria
                  </label>
                  <select
                    id="prod-cat"
                    value={editingProduct.category}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        category: e.target.value as Product['category'],
                      })
                    }
                    className="w-full h-10 px-3 border border-slate-300 text-sm bg-white"
                  >
                    <option value="tenis">Tênis</option>
                    <option value="chinelos">Chinelos</option>
                    <option value="camisetas">Camisetas</option>
                    <option value="bermudas">Bermudas</option>
                    <option value="acessorios">Acessórios</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="prod-price" className="block text-xs font-semibold text-slate-700 mb-1">
                    Preço (R$) *
                  </label>
                  <input
                    id="prod-price"
                    type="number"
                    step="0.01"
                    value={editingProduct.price}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        price: Number(e.target.value),
                      })
                    }
                    className="w-full h-10 px-3 border border-slate-300 text-sm font-mono-tabular"
                  />
                </div>

                <div>
                  <label htmlFor="prod-orig" className="block text-xs font-semibold text-slate-700 mb-1">
                    Preço Original (opcional)
                  </label>
                  <input
                    id="prod-orig"
                    type="number"
                    step="0.01"
                    value={editingProduct.originalPrice ?? ''}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        originalPrice: e.target.value ? Number(e.target.value) : undefined,
                      })
                    }
                    className="w-full h-10 px-3 border border-slate-300 text-sm font-mono-tabular"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="prod-img" className="block text-xs font-semibold text-slate-700 mb-1">
                    Fotografia de Estúdio
                  </label>
                  <select
                    id="prod-img"
                    value={editingProduct.image}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, image: e.target.value })
                    }
                    className="w-full h-10 px-3 border border-slate-300 text-sm bg-white"
                  >
                    {IMAGE_CHOICES.map((img) => (
                      <option key={img.url} value={img.url}>
                        {img.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Estoque por Tamanho
                  </span>
                  <div className="grid grid-cols-4 gap-2">
                    {Object.entries(editingProduct.sizes).map(([sz, qty]) => (
                      <div key={sz} className="border border-slate-200 p-2">
                        <label
                          htmlFor={`sz-${sz}`}
                          className="block text-[11px] font-mono-tabular text-slate-500 mb-1"
                        >
                          Tam. {sz}
                        </label>
                        <input
                          id={`sz-${sz}`}
                          type="number"
                          min="0"
                          value={qty}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              sizes: {
                                ...editingProduct.sizes,
                                [sz]: Math.max(0, Number(e.target.value)),
                              },
                            })
                          }
                          className="w-full h-8 px-2 border border-slate-300 text-xs font-mono-tabular"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="prod-desc" className="block text-xs font-semibold text-slate-700 mb-1">
                    Descrição Editorial
                  </label>
                  <textarea
                    id="prod-desc"
                    rows={3}
                    value={editingProduct.description}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, description: e.target.value })
                    }
                    className="w-full p-3 border border-slate-300 text-sm"
                  />
                </div>
              </div>

              {productFormError && (
                <p className="text-xs font-semibold text-rose-600">{productFormError}</p>
              )}

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="h-10 px-4 border border-slate-300 text-xs font-semibold text-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="h-10 px-6 bg-[#0B63CE] hover:bg-[#094FA6] text-white text-xs font-semibold uppercase tracking-wide"
                >
                  Salvar Produto
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
