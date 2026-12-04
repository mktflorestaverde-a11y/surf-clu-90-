import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  INITIAL_COUPONS,
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
} from './data/seedData';
import { auth, loginWithGoogle, logoutGoogle } from './firebase';
import {
  cancelNfeApi,
  createCouponApi,
  createOrderApi,
  deleteCouponApi,
  deleteProductApi,
  emitNfeApi,
  fetchStoreState,
  generateMelhorEnvioShipmentApi,
  saveCustomerProfileApi,
  saveIntegrationsApi,
  saveProductApi,
  saveStoreThemeApi,
  toggleCouponApi,
  updateOrderApi,
} from './services/apiClient';
import {
  fetchRewardWalletFromFirestore,
  subscribeToAuthenticatedOrders,
  syncAdminSettingsToFirestore,
  syncCustomerAndOrderToFirestore,
  syncCustomerProfileToFirestore,
  syncInvoiceToFirestore,
  syncRewardWalletToFirestore,
} from './services/firestoreService';
import type {
  AppView,
  CartItem,
  CategorySlug,
  Coupon,
  CustomerRecord,
  FilterState,
  IntegrationSettingsPublic,
  InvoiceRecord,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
  RewardWallet,
  ShippingAddress,
  ShippingQuoteOption,
  StoreThemeId,
} from './types/store';
import {
  calculateCartTotals,
  getAvailableSizes,
} from './utils/storeLogic';
import {
  createInitialRewardWallet,
  creditPurchaseCoinsToWallet,
  executeWheelSpin,
  sanitizeRewardWallet,
} from './utils/wheelLogic';
import { getStoreTheme } from './utils/storeTheme';
import { AccountView } from './components/AccountView';
import { AdminView } from './components/AdminView';
import { CartDrawer } from './components/CartDrawer';
import { CatalogView } from './components/CatalogView';
import { CheckoutView } from './components/CheckoutView';
import { CompareModal } from './components/CompareModal';
import { HomeView } from './components/HomeView';
import { Kit3DView } from './components/Kit3DView';
import { PrizeWheelModal } from './components/PrizeWheelModal';
import { ProductDetailView } from './components/ProductDetailView';
import { SeasonalBackdropRain } from './components/SeasonalBackdropRain';
import { StoreFooter } from './components/StoreFooter';
import { StoreHeader } from './components/StoreHeader';

const CART_STORAGE_KEY = 'surf_club_cart_prefs_v2';
const WHEEL_WALLET_STORAGE_KEY = 'surf_club_wheel_wallet_v1';
const WHEEL_COUPONS_STORAGE_KEY = 'surf_club_wheel_coupons_v1';

const DEFAULT_INTEGRATIONS: IntegrationSettingsPublic = {
  melhorEnvioEnvironment: 'sandbox',
  melhorEnvioOriginCep: '11010-100',
  melhorEnvioHasToken: false,
  melhorEnvioTokenMasked: '',
  fiscalCnpj: '48.912.345/0001-90',
  fiscalIe: '110042490114',
  fiscalRazaoSocial: 'SURF CLUB ESPORTES E COMERCIO LTDA',
  fiscalNomeFantasia: 'SURF CLUB',
  fiscalRegime: 'Simples Nacional',
  fiscalSeries: '1',
  fiscalNextNumber: 1001,
  fiscalEnvironment: 'homologacao',
  fiscalProvider: 'sefaz_proprio',
  fiscalHasToken: false,
  fiscalTokenMasked: '',
};

const DEFAULT_FILTERS: FilterState = {
  category: 'all',
  brand: 'all',
  size: 'all',
  maxPrice: null,
  search: '',
  sort: 'featured',
};

function loadCartPrefs(): {
  cart: CartItem[];
  favorites: string[];
  guestOrderIds: string[];
} {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as {
        cart?: CartItem[];
        favorites?: string[];
        guestOrderIds?: string[];
      };
      return {
        cart: Array.isArray(parsed.cart) ? parsed.cart : [],
        favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
        guestOrderIds: Array.isArray(parsed.guestOrderIds)
          ? parsed.guestOrderIds
          : [],
      };
    }
  } catch {
    // ignore
  }
  return { cart: [], favorites: [], guestOrderIds: [] };
}

function loadVisitorWheelWallet(): RewardWallet {
  try {
    const raw = localStorage.getItem(WHEEL_WALLET_STORAGE_KEY);
    if (raw) {
      return sanitizeRewardWallet(JSON.parse(raw));
    }
  } catch {
    // ignore storage read errors
  }
  return createInitialRewardWallet();
}

function loadVisitorWheelCoupons(): Coupon[] {
  try {
    const raw = localStorage.getItem(WHEEL_COUPONS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as Coupon[]) : [];
    }
  } catch {
    // ignore storage read errors
  }
  return [];
}

function mergeCouponsList(base: Coupon[], extras: Coupon[]): Coupon[] {
  const byCode = new Map<string, Coupon>();
  for (const c of extras) {
    if (c?.code) byCode.set(c.code.toUpperCase(), c);
  }
  for (const c of base) {
    if (c?.code && !byCode.has(c.code.toUpperCase())) {
      byCode.set(c.code.toUpperCase(), c);
    }
  }
  return Array.from(byCode.values());
}

export default function App() {
  const [initialPrefs] = useState(() => loadCartPrefs());
  const [initialWheelWallet] = useState(() => loadVisitorWheelWallet());
  const [initialWheelCoupons] = useState(() => loadVisitorWheelCoupons());

  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [orders, setOrders] = useState<Order[]>(INITIAL_ORDERS);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>(() =>
    mergeCouponsList(INITIAL_COUPONS, initialWheelCoupons)
  );
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [integrations, setIntegrations] =
    useState<IntegrationSettingsPublic>(DEFAULT_INTEGRATIONS);
  const [storeTheme, setStoreTheme] = useState<StoreThemeId>('default');

  const [cart, setCart] = useState<CartItem[]>(initialPrefs.cart);
  const [favorites, setFavorites] = useState<string[]>(initialPrefs.favorites);
  const [guestOrderIds, setGuestOrderIds] = useState<string[]>(
    initialPrefs.guestOrderIds
  );
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [currentView, setCurrentView] = useState<AppView>('home');
  const [selectedProductId, setSelectedProductId] = useState<string>(
    INITIAL_PRODUCTS[0]?.id ?? ''
  );
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareModalOpen, setCompareModalOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [wallet, setWallet] = useState<RewardWallet>(initialWheelWallet);
  const [wheelCoupons, setWheelCoupons] = useState<Coupon[]>(initialWheelCoupons);
  const [wheelOpen, setWheelOpen] = useState(() => {
    return !initialWheelWallet.initialSpinClaimed && initialWheelWallet.coins > 0;
  });
  const [lastOrderCoinsEarned, setLastOrderCoinsEarned] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const wheelAutoPromptHandledRef = useRef(
    !initialWheelWallet.initialSpinClaimed && initialWheelWallet.coins > 0
  );

  // Hydrate persistent state from server database on boot
  useEffect(() => {
    let active = true;
    fetchStoreState()
      .then((state) => {
        if (!active) return;
        if (state.products?.length > 0) setProducts(state.products);
        if (Array.isArray(state.orders)) setOrders(state.orders);
        if (Array.isArray(state.customers)) setCustomers(state.customers);
        if (Array.isArray(state.coupons)) {
          setCoupons((prev) =>
            mergeCouponsList(
              state.coupons,
              prev.filter((c) => c.code.startsWith('ROLETA'))
            )
          );
        }
        if (Array.isArray(state.invoices)) setInvoices(state.invoices);
        if (state.storeTheme) setStoreTheme(state.storeTheme);
        if (state.integrations) setIntegrations(state.integrations);
      })
      .catch((err) => {
        console.warn('Não foi possível sincronizar estado inicial da API:', err);
      });
    return () => {
      active = false;
    };
  }, []);

  // Track Firebase Google Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Attach Firestore realtime listener and sync reward wallet when authenticated & ready
  useEffect(() => {
    if (!authReady || !authUser) return;
    fetchRewardWalletFromFirestore(authUser)
      .then((remoteWallet) => {
        if (remoteWallet && remoteWallet.totalEarnedCoins > 0) {
          setWallet((prev) =>
            remoteWallet.history.length >= prev.history.length
              ? remoteWallet
              : prev
          );
        }
      })
      .catch(() => {
        // Ignore offline wallet sync issues
      });

    const unsub = subscribeToAuthenticatedOrders(authUser, (remoteOrders) => {
      if (remoteOrders.length === 0) return;
      setOrders((prev) =>
        prev.map((ord) => {
          const match = remoteOrders.find((r) => r.id === ord.id);
          if (!match) return ord;
          return {
            ...ord,
            status: match.status,
            trackingCode: match.trackingCode ?? ord.trackingCode,
          };
        })
      );
    });
    return () => unsub();
  }, [authReady, authUser]);

  // Save cart, favorites & guest session order IDs locally
  useEffect(() => {
    try {
      localStorage.setItem(
        CART_STORAGE_KEY,
        JSON.stringify({ cart, favorites, guestOrderIds })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [cart, favorites, guestOrderIds]);

  // Persist visitor prize wheel wallet & minted wheel coupons locally across reloads/deploys
  useEffect(() => {
    try {
      localStorage.setItem(WHEEL_WALLET_STORAGE_KEY, JSON.stringify(wallet));
    } catch {
      // Ignore storage quota errors
    }
  }, [wallet]);

  useEffect(() => {
    try {
      localStorage.setItem(
        WHEEL_COUPONS_STORAGE_KEY,
        JSON.stringify(wheelCoupons)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [wheelCoupons]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLoginGoogle = async () => {
    try {
      const user = await loginWithGoogle();
      showToast(`Bem-vindo, ${user.displayName || user.email}!`);
    } catch (err) {
      showToast(
        err instanceof Error ? `Erro no login Google: ${err.message}` : 'Não foi possível entrar.'
      );
    }
  };

  const handleLogoutGoogle = async () => {
    await logoutGoogle();
    showToast('Sessão encerrada.');
  };

  const handleNavigateHome = () => {
    setCurrentView('home');
    scrollToTop();
  };

  const handleNavigateCategory = (category: CategorySlug, brand = 'all') => {
    setFilters({
      ...DEFAULT_FILTERS,
      category,
      brand,
    });
    setCurrentView('catalog');
    scrollToTop();
  };

  const handleSearchSubmit = (query: string) => {
    setFilters({
      ...DEFAULT_FILTERS,
      search: query,
    });
    setCurrentView('catalog');
    scrollToTop();
  };

  const handleOpenProduct = (productId: string) => {
    setSelectedProductId(productId);
    setCurrentView('product');
    scrollToTop();
  };

  const handleToggleFavorite = (productId: string) => {
    setFavorites((prev) => {
      const exists = prev.includes(productId);
      showToast(exists ? 'Removido dos favoritos.' : 'Salvo nos seus favoritos.');
      return exists ? prev.filter((id) => id !== productId) : [...prev, productId];
    });
  };

  const handleToggleCompare = (productId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(productId)) {
        return prev.filter((id) => id !== productId);
      }
      if (prev.length >= 3) {
        showToast('Máximo de 3 produtos por comparação.');
        return prev;
      }
      return [...prev, productId];
    });
  };

  const handleAddToCart = (productId: string, size: string, openDrawer = true) => {
    const product = products.find((p) => p.id === productId);
    if (!product) return;
    const stockForSize = product.sizes[size] ?? 0;
    if (stockForSize <= 0) return;

    setCart((prev) => {
      const existing = prev.find(
        (item) => item.productId === productId && item.size === size
      );
      if (existing) {
        const nextQty = Math.min(stockForSize, existing.quantity + 1);
        return prev.map((item) =>
          item.productId === productId && item.size === size
            ? { ...item, quantity: nextQty }
            : item
        );
      }
      return [...prev, { productId, size, quantity: 1 }];
    });

    if (openDrawer) {
      setCartOpen(true);
    } else {
      showToast(`${product.name} (${size}) adicionado à sacola.`);
    }
  };

  const handleQuickAdd = (product: Product) => {
    const available = getAvailableSizes(product);
    if (available.length === 0) return;
    handleAddToCart(product.id, available[0], true);
  };

  const handleAddKitToCart = (items: { productId: string; size: string }[]) => {
    setCart((prev) => {
      let next = [...prev];
      for (const entry of items) {
        const product = products.find((p) => p.id === entry.productId);
        if (!product) continue;
        const stockForSize = product.sizes[entry.size] ?? 0;
        if (stockForSize <= 0) continue;

        const idx = next.findIndex(
          (c) => c.productId === entry.productId && c.size === entry.size
        );
        if (idx >= 0) {
          next[idx] = {
            ...next[idx],
            quantity: Math.min(stockForSize, next[idx].quantity + 1),
          };
        } else {
          next = [...next, { productId: entry.productId, size: entry.size, quantity: 1 }];
        }
      }
      return next;
    });
    setCartOpen(true);
    showToast(`Kit completo (${items.length} peças) adicionado à sacola.`);
  };

  const handleBuyNow = (productId: string, size: string) => {
    handleAddToCart(productId, size, false);
    setCartOpen(false);
    setCurrentView('checkout');
    scrollToTop();
  };

  const handleUpdateCartQty = (productId: string, size: string, delta: number) => {
    const product = products.find((p) => p.id === productId);
    const maxStock = product?.sizes[size] ?? 10;

    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId || item.size !== size) return item;
          const nextQty = Math.min(maxStock, item.quantity + delta);
          return { ...item, quantity: nextQty };
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveCartItem = (productId: string, size: string) => {
    setCart((prev) =>
      prev.filter((item) => !(item.productId === productId && item.size === size))
    );
  };

  const handlePlaceOrder = async ({
    address,
    paymentMethod,
    installments,
    expressShipping,
    selectedShipping,
  }: {
    address: ShippingAddress;
    paymentMethod: PaymentMethod;
    installments: number;
    expressShipping: boolean;
    selectedShipping?: ShippingQuoteOption;
  }): Promise<Order> => {
    const baseTotals = calculateCartTotals(
      cart,
      products,
      coupons,
      couponCode,
      paymentMethod,
      expressShipping
    );

    const effectiveShipping = selectedShipping
      ? selectedShipping.price
      : baseTotals.shippingCost;
    const afterCoupon = Math.max(
      0,
      Math.round((baseTotals.subtotal - baseTotals.couponDiscount) * 100) / 100
    );
    const effectiveTotal = Math.max(
      0,
      Math.round((afterCoupon - baseTotals.pixDiscount + effectiveShipping) * 100) / 100
    );

    const orderItems = cart
      .map((item) => {
        const product = products.find((p) => p.id === item.productId);
        if (!product) return null;
        return {
          productId: product.id,
          productName: product.name,
          brand: product.brand,
          image: product.image,
          size: item.size,
          quantity: item.quantity,
          unitPrice: product.price,
          sku: product.sku,
          category: product.category,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const maxNumericId = orders.reduce((max, o) => {
      const m = Number(o.id.replace(/\D/g, ''));
      return Number.isFinite(m) && m > max ? m : max;
    }, 1248);

    const newOrder: Order = {
      id: `SC-${maxNumericId + 1}`,
      userId: authUser?.uid,
      customerName: address.fullName.trim(),
      customerEmail: address.email.trim(),
      customerPhone: address.phone.trim(),
      customerCpf: address.cpf.trim(),
      cep: address.cep.trim(),
      street: address.street.trim(),
      number: address.number.trim(),
      complement: address.complement.trim(),
      neighborhood: address.neighborhood.trim(),
      city: address.city.trim(),
      state: address.state.trim().toUpperCase(),
      createdAt: new Date().toISOString().slice(0, 10),
      status: 'Pendente',
      paymentMethod,
      installments,
      items: orderItems,
      subtotal: baseTotals.subtotal,
      discount: baseTotals.couponDiscount + baseTotals.pixDiscount,
      shippingCost: effectiveShipping,
      shippingCarrier: selectedShipping?.company ?? 'Correios',
      shippingService: selectedShipping?.name ?? (expressShipping ? 'SEDEX' : 'PAC'),
      total: effectiveTotal,
      couponCode: baseTotals.appliedCoupon?.code,
    };

    const result = await createOrderApi({
      order: newOrder,
      address,
      userId: authUser?.uid,
    });

    setOrders((prev) => [result.order, ...prev]);
    if (!authUser) {
      setGuestOrderIds((prev) =>
        prev.includes(result.order.id) ? prev : [result.order.id, ...prev]
      );
    }
    setProducts(result.products);
    setCoupons(mergeCouponsList(result.coupons, wheelCoupons));
    setCustomers(result.customers);
    const credited = creditPurchaseCoinsToWallet(wallet, result.order.total);
    if (credited.coinsEarned > 0) {
      setWallet(credited.wallet);
    }
    setLastOrderCoinsEarned(credited.coinsEarned);
    setCart([]);
    setCouponCode('');

    if (authUser) {
      await syncCustomerAndOrderToFirestore(result.order, address, authUser, {
        ordersCount: result.customer.ordersCount,
        totalSpent: result.customer.totalSpent,
      });
      if (credited.coinsEarned > 0) {
        await syncRewardWalletToFirestore(credited.wallet, authUser);
      }
    }

    showToast(
      credited.coinsEarned > 0
        ? `Pedido #${result.order.id} salvo! Você ganhou +${credited.coinsEarned} moeda(s) na Roleta.`
        : `Pedido #${result.order.id} salvo na base de dados.`
    );
    return result.order;
  };

  const handleSpinWheel = async () => {
    const outcome = executeWheelSpin(wallet);
    setWallet(outcome.wallet);
    setWheelCoupons((prev) => [outcome.coupon, ...prev].slice(0, 20));
    setCoupons((prev) => mergeCouponsList(prev, [outcome.coupon]));

    // Best-effort backend + Firestore persistence (never blocks spin on static/deployed hosts)
    void createCouponApi(outcome.coupon).catch(() => {
      // Coupon remains active in localStorage & state even without API backend
    });
    if (authUser) {
      void syncRewardWalletToFirestore(outcome.wallet, authUser);
    }
    return {
      winningIndex: outcome.winningIndex,
      discountPercent: outcome.discountPercent,
      coupon: outcome.coupon,
    };
  };

  const handleApplyWheelCoupon = (code: string) => {
    setCouponCode(code);
    showToast(`Cupom ${code} aplicado na sua sacola!`);
  };

  const handleSaveCustomerProfile = async (profile: Partial<CustomerRecord>) => {
    const res = await saveCustomerProfileApi(profile);
    setCustomers(res.customers);
    if (authUser) {
      await syncCustomerProfileToFirestore(res.customer, authUser);
    }
    showToast('Dados do cliente salvos com sucesso.');
  };

  // Admin handlers
  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    try {
      const updated = await updateOrderApi(orderId, { status });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      showToast(`Pedido #${orderId} atualizado para ${status}.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao atualizar pedido.');
    }
  };

  const handleGenerateShipment = async (orderId: string) => {
    try {
      const res = await generateMelhorEnvioShipmentApi(orderId);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
      showToast(
        `Etiqueta Melhor Envio gerada (${res.order.trackingCode}) para pedido #${orderId}.`
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao gerar etiqueta no Melhor Envio.'
      );
    }
  };

  const handleEmitInvoice = async (orderId: string): Promise<InvoiceRecord> => {
    const res = await emitNfeApi(orderId);
    setInvoices((prev) => [res.invoice, ...prev]);
    setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
    setIntegrations(res.integrations);
    if (authUser) {
      await syncInvoiceToFirestore(authUser, res.invoice, res.order);
    }
    showToast(`NF-e nº ${res.invoice.number} autorizada com sucesso.`);
    return res.invoice;
  };

  const handleCancelInvoice = async (invoiceId: string, justification: string) => {
    const res = await cancelNfeApi(invoiceId, justification);
    setInvoices((prev) => prev.map((i) => (i.id === invoiceId ? res.invoice : i)));
    if (res.order) {
      setOrders((prev) => prev.map((o) => (o.id === res.order!.id ? res.order! : o)));
    }
    showToast(`NF-e nº ${res.invoice.number} cancelada.`);
  };

  const handleSaveIntegrations = async (payload: {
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
  }) => {
    const updated = await saveIntegrationsApi(payload);
    setIntegrations(updated);
    if (authUser) {
      await syncAdminSettingsToFirestore(authUser, storeTheme, updated);
    }
    showToast('Configurações de Melhor Envio e Emissor NF-e salvas.');
  };

  const handleSaveProduct = async (product: Product, isNew: boolean) => {
    try {
      const updated = await saveProductApi(product);
      setProducts(updated);
      showToast(
        isNew
          ? `Produto "${product.name}" adicionado ao catálogo.`
          : `Produto "${product.name}" atualizado.`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao salvar produto.');
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    try {
      const updated = await deleteProductApi(productId);
      setProducts(updated);
      setCart((prev) => prev.filter((c) => c.productId !== productId));
      showToast('Produto removido do catálogo.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao remover produto.');
    }
  };

  const handleCreateCoupon = async (coupon: Omit<Coupon, 'id' | 'uses'>) => {
    const newCoupon: Coupon = {
      ...coupon,
      id: `cp-${Date.now()}`,
      uses: 0,
    };
    try {
      const updated = await createCouponApi(newCoupon);
      setCoupons(updated);
      showToast(`Cupom ${newCoupon.code} criado.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao criar cupom.');
    }
  };

  const handleToggleCoupon = async (couponId: string) => {
    try {
      const updated = await toggleCouponApi(couponId);
      setCoupons(updated);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao atualizar cupom.');
    }
  };

  const handleDeleteCoupon = async (couponId: string) => {
    try {
      const updated = await deleteCouponApi(couponId);
      setCoupons(updated);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao remover cupom.');
    }
  };

  const handleChangeStoreTheme = async (themeId: StoreThemeId) => {
    setStoreTheme(themeId);
    try {
      await saveStoreThemeApi(themeId);
      if (authUser) {
        await syncAdminSettingsToFirestore(authUser, themeId, integrations);
      }
    } catch {
      // keep optimistic update
    }
    showToast(`Estética "${getStoreTheme(themeId).name}" ativada na loja.`);
  };

  const activeTheme = getStoreTheme(storeTheme);
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const selectedProduct =
    products.find((p) => p.id === selectedProductId) ?? products[0];
  const compareProducts = products.filter((p) => compareIds.includes(p.id));
  const favoriteProducts = products.filter((p) => favorites.includes(p.id));
  const savedCustomer = authUser?.email
    ? customers.find(
        (c) => c.email.toLowerCase() === authUser.email?.toLowerCase()
      ) ?? null
    : null;
  const accountOrders = authUser?.email
    ? orders.filter(
        (o) =>
          o.userId === authUser.uid ||
          o.customerEmail.toLowerCase() === authUser.email?.toLowerCase()
      )
    : orders.filter((o) => guestOrderIds.includes(o.id));

  if (currentView === 'admin') {
    return (
      <>
        <AdminView
          products={products}
          orders={orders}
          customers={customers}
          coupons={coupons}
          invoices={invoices}
          integrations={integrations}
          storeTheme={storeTheme}
          onChangeStoreTheme={(id) => void handleChangeStoreTheme(id)}
          onBackToStore={handleNavigateHome}
          onUpdateOrderStatus={(id, status) => void handleUpdateOrderStatus(id, status)}
          onGenerateShipment={handleGenerateShipment}
          onEmitInvoice={handleEmitInvoice}
          onCancelInvoice={handleCancelInvoice}
          onSaveIntegrations={handleSaveIntegrations}
          onSaveProduct={(p, isNew) => void handleSaveProduct(p, isNew)}
          onDeleteProduct={(id) => void handleDeleteProduct(id)}
          onCreateCoupon={(cp) => void handleCreateCoupon(cp)}
          onToggleCoupon={(id) => void handleToggleCoupon(id)}
          onDeleteCoupon={(id) => void handleDeleteCoupon(id)}
        />
        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-5 right-5 z-50 bg-[#08182E] text-white text-xs font-medium px-4 py-3 shadow-lg border border-slate-700"
          >
            {toastMessage}
          </div>
        )}
      </>
    );
  }

  return (
    <div className={`relative min-h-screen flex flex-col transition-colors ${activeTheme.pageBg}`}>
      <SeasonalBackdropRain themeId={activeTheme.id} />
      <StoreHeader
        theme={activeTheme}
        currentView={currentView}
        activeCategory={filters.category}
        cartCount={cartCount}
        wheelCoins={wallet.coins}
        searchQuery={filters.search}
        onSearchSubmit={handleSearchSubmit}
        onNavigateHome={handleNavigateHome}
        onNavigateCategory={(cat) => handleNavigateCategory(cat)}
        onNavigateView={(view) => {
          setCurrentView(view);
          scrollToTop();
        }}
        onOpenCart={() => setCartOpen(true)}
        onOpenWheel={() => setWheelOpen(true)}
      />

      <main className="flex-1">
        {currentView === 'home' && (
          <HomeView
            theme={activeTheme}
            products={products}
            favorites={favorites}
            compareIds={compareIds}
            onNavigateCategory={handleNavigateCategory}
            onOpenProduct={handleOpenProduct}
            onOpenKit3D={() => {
              setCurrentView('kit3d');
              scrollToTop();
            }}
            onToggleFavorite={handleToggleFavorite}
            onToggleCompare={handleToggleCompare}
            onQuickAdd={handleQuickAdd}
          />
        )}

        {currentView === 'kit3d' && (
          <Kit3DView
            theme={activeTheme}
            products={products}
            onBackHome={handleNavigateHome}
            onOpenProduct={handleOpenProduct}
            onAddKitToCart={handleAddKitToCart}
          />
        )}

        {currentView === 'catalog' && (
          <CatalogView
            theme={activeTheme}
            products={products}
            filters={filters}
            favorites={favorites}
            compareIds={compareIds}
            onUpdateFilters={(patch) => setFilters((prev) => ({ ...prev, ...patch }))}
            onResetFilters={() => setFilters(DEFAULT_FILTERS)}
            onOpenProduct={handleOpenProduct}
            onToggleFavorite={handleToggleFavorite}
            onToggleCompare={handleToggleCompare}
            onOpenCompareModal={() => setCompareModalOpen(true)}
            onQuickAdd={handleQuickAdd}
          />
        )}

        {currentView === 'product' && selectedProduct && (
          <ProductDetailView
            theme={activeTheme}
            product={selectedProduct}
            relatedProducts={products
              .filter((p) => p.id !== selectedProduct.id)
              .slice(0, 4)}
            isFavorite={favorites.includes(selectedProduct.id)}
            onBack={() => setCurrentView('catalog')}
            onNavigateCategory={(cat) => handleNavigateCategory(cat)}
            onOpenProduct={handleOpenProduct}
            onToggleFavorite={handleToggleFavorite}
            onAddToCart={handleAddToCart}
            onBuyNow={handleBuyNow}
          />
        )}

        {currentView === 'checkout' && (
          <CheckoutView
            theme={activeTheme}
            cart={cart}
            products={products}
            coupons={coupons}
            couponCode={couponCode}
            authUser={authUser}
            savedCustomer={savedCustomer}
            onLoginGoogle={handleLoginGoogle}
            onApplyCoupon={setCouponCode}
            onBackToStore={() => handleNavigateCategory('all')}
            onPlaceOrder={handlePlaceOrder}
            onGoToOrders={() => {
              setCurrentView('account');
              scrollToTop();
            }}
            lastOrderCoinsEarned={lastOrderCoinsEarned}
            onOpenPrizeWheel={() => setWheelOpen(true)}
          />
        )}

        {currentView === 'account' && (
          <AccountView
            theme={activeTheme}
            authUser={authUser}
            orders={accountOrders}
            invoices={invoices}
            favoriteProducts={favoriteProducts}
            savedCustomer={savedCustomer}
            onLoginGoogle={handleLoginGoogle}
            onLogoutGoogle={handleLogoutGoogle}
            onSaveCustomerProfile={handleSaveCustomerProfile}
            onOpenProduct={handleOpenProduct}
            onToggleFavorite={handleToggleFavorite}
            onExploreCatalog={() => handleNavigateCategory('all')}
          />
        )}
      </main>

      <StoreFooter
        theme={activeTheme}
        onNavigateCategory={(cat) => handleNavigateCategory(cat)}
        onNavigateView={(view) => {
          setCurrentView(view);
          scrollToTop();
        }}
      />

      <CartDrawer
        theme={activeTheme}
        isOpen={cartOpen}
        cart={cart}
        products={products}
        coupons={coupons}
        couponCode={couponCode}
        onApplyCoupon={setCouponCode}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onGoToCheckout={() => {
          setCartOpen(false);
          setCurrentView('checkout');
          scrollToTop();
        }}
        onExploreCatalog={() => handleNavigateCategory('all')}
      />

      <CompareModal
        theme={activeTheme}
        products={compareProducts}
        isOpen={compareModalOpen}
        onClose={() => setCompareModalOpen(false)}
        onRemove={(id) => {
          setCompareIds((prev) => {
            const next = prev.filter((item) => item !== id);
            if (next.length === 0) setCompareModalOpen(false);
            return next;
          });
        }}
        onOpenProduct={handleOpenProduct}
      />

      <PrizeWheelModal
        theme={activeTheme}
        isOpen={wheelOpen}
        wallet={wallet}
        appliedCouponCode={couponCode}
        onClose={() => {
          wheelAutoPromptHandledRef.current = true;
          setWheelOpen(false);
        }}
        onSpin={handleSpinWheel}
        onApplyCoupon={handleApplyWheelCoupon}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 text-xs font-medium px-4 py-3 shadow-lg border ${
            activeTheme.isDark
              ? 'bg-[#F59E0B] text-zinc-950 border-amber-400'
              : 'bg-[#08182E] text-white border-slate-700'
          }`}
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
